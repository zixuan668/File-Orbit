const {_electron:electron}=require('playwright');
const {getMain}=require('./helpers.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),dir=await fs.mkdtemp(path.join(root,'work/workspace-'));
 const files=['报告.txt','数据一.csv','数据二.csv','数据三.csv','参考.txt'].map(name=>path.join(dir,name));
 for(const file of files)await fs.writeFile(file,'本地预览内容');
 const env={...process.env,FILE_ORBIT_TEST_DATA:path.join(dir,'data')};delete env.ELECTRON_RUN_AS_NODE;
 const app=await electron.launch({args:[root],env});const errors=[];
 try{
  const p=await getMain(app);p.setDefaultTimeout(10000);p.on('pageerror',error=>errors.push(error.message));await p.emulateMedia({reducedMotion:'reduce'});
  const row=name=>p.locator('.file-row').filter({hasText:name});
  async function add(paths,selector){await app.evaluate(({dialog},paths)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});},paths);await p.locator(selector).click();}
  async function undo(){await p.locator('#toast-undo').click();await p.waitForFunction(()=>!busy&&document.querySelector('#toast').textContent==='已撤销上一步');}
  await add([files[0]],'#main-drop');await add(files.slice(1,4),'#wheel [data-relation=data]');await add([files[4]],'#wheel [data-relation=references]');
  await p.locator('#tab-delivery').click();await p.locator('#project-title').fill('交互体验测试');assert.equal(await p.locator('#file-editor').isVisible(),false);
  await row('数据一.csv').locator('.file-select').click();assert.equal(await p.locator('#inspector-file').isVisible(),true);assert.equal(await p.locator('#inspector-delivery').isVisible(),false);
  await p.locator('#wheel [data-relation=data]').click();assert.equal(await p.locator('.file-row').count(),3);assert.equal(await p.locator('#sector-drawer').count(),0);assert.equal(await p.locator('#wheel .category-active').getAttribute('data-relation'),'data');
  await p.locator('#toggle-wheel').click();assert.equal(await p.locator('.orbit-panel').isVisible(),false);await p.locator('#toggle-wheel').click();
  await row('数据一.csv').locator('.file-select').click();await row('数据二.csv').locator('.file-select').click({modifiers:['Control']});assert.equal(await p.locator('.file-row.bulk-selected').count(),2);
  await p.locator('#bulk-status').selectOption('final');assert.equal(await p.evaluate(()=>project.files.filter(f=>f.status==='final').length),2);await undo();assert.equal(await p.evaluate(()=>project.files.filter(f=>f.status==='final').length),0);
  await row('数据一.csv').locator('.file-select').click();await row('数据三.csv').locator('.file-select').click({modifiers:['Shift']});assert.equal(await p.locator('.file-row.bulk-selected').count(),3);
  assert.equal(await p.locator('#bulk-relation option[value=main]').isDisabled(),true);await p.locator('#bulk-relation').selectOption('images');assert.equal(await p.locator('.file-row').count(),0);await undo();
  await p.locator('#select-visible').check();await p.locator('#search').fill('数据一');assert.equal(await p.locator('#bulk-count').textContent(),'已选 1 份');await p.locator('#search').fill('');
  await p.locator('#bulk-clear').click();await row('数据一.csv').locator('input').check();await row('数据二.csv').locator('input').check();
  await p.evaluate(()=>{const transfer=new DataTransfer(),source=document.querySelector('.bulk-selected .file-select');source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:transfer}));document.querySelector('#relation-nav [data-filter=main]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));source.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:transfer}));});
  await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('主文件只能有一份'));assert.equal(await p.evaluate(()=>project.files.find(f=>f.relation==='main').name),'报告.txt');
  await row('数据一.csv').locator('.file-select').dragTo(p.locator('#relation-nav [data-filter=versions]'));
  await p.waitForFunction(()=>project.files.filter(f=>f.relation==='versions').length===2);await undo();
  await p.locator('#select-visible').check();await p.locator('#bulk-remove').click();await p.waitForFunction(()=>project.files.length===2);await undo();assert.equal(await p.locator('.file-row').count(),3);
  for(const file of files)await fs.access(file);
  await row('数据一.csv').locator('.file-select').click();await p.keyboard.press('ArrowDown');assert.equal(await p.locator('.editor-filename').textContent(),'数据二.csv');
  const before=await p.locator('#file-preview details').evaluate(el=>el.open);await p.keyboard.press('Space');assert.equal(await p.locator('#file-preview details').evaluate(el=>el.open),!before);
  await p.keyboard.press('Control+f');assert.equal(await p.locator('#search').evaluate(el=>el===document.activeElement),true);
  await row('数据二.csv').locator('.file-select').click({button:'right'});await p.locator('[data-file-action=copy]').click();assert.equal(await require('./helpers.cjs').copiedValue(app,p,'文件路径已复制'),files[2]);
  await app.evaluate(({shell})=>{global.revealedPath=null;shell.showItemInFolder=filename=>{global.revealedPath=filename;};});
  await row('数据二.csv').locator('.file-select').click({button:'right'});await p.locator('[data-file-action=reveal]').click();assert.equal(await app.evaluate(()=>global.revealedPath),files[2]);
  await p.locator('#tab-delivery').click();assert.equal(await p.locator('#project-title').inputValue(),'交互体验测试');await p.locator('#tab-file').click();
  await p.locator('#select-visible').check();await p.screenshot({path:path.join(dir,'workspace-light.png')});
  await p.locator('#settings').click();await p.locator('[data-preference=themeMode]').selectOption('dark');await p.locator('#settings-back').click();await p.screenshot({path:path.join(dir,'workspace-dark.png')});
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html')).setBounds({x:0,y:0,width:900,height:720}));
  await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await p.screenshot({path:path.join(dir,'workspace-small.png')});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({result:'PASS',checks:['linked category list','inspector tabs','collapse','Ctrl and Shift selection','batch status/relation/remove and undo','filtered selection','multi-file drag','source files untouched','keyboard and context menu','dark/narrow layout'],screenshots:dir}));
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(error=>{console.error(error);process.exitCode=1;});
