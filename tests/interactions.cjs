const {_electron:electron}=require('playwright');const {getMain}=require('./helpers.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
const root=path.resolve(__dirname,'..'),dir=await fs.mkdtemp(path.join(root,'work/interactions-'));
const report=path.join(dir,'报告.txt'),data=path.join(dir,'数据.csv'),pic=path.join(dir,'图片.png'),pdf=path.join(dir,'说明.pdf');
await fs.writeFile(report,'报告正文');await fs.writeFile(data,'<script>not executable</script>\na,b');await fs.writeFile(pic,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJYQAAAAASUVORK5CYII=','base64'));
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length 41 >>\nstream\nBT /F1 20 Tf 30 200 Td (PDF preview) Tj ET\nendstream'];
let source='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(source));source+=`${i+1} 0 obj\n${o}\nendobj\n`;});const x=Buffer.byteLength(source);source+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;await fs.writeFile(pdf,source);
const env={...process.env,FILE_ORBIT_TEST_DATA:path.join(dir,'data')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({args:[root],env});const errors=[];
try{
 const p=await getMain(app);p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));await p.emulateMedia({reducedMotion:'reduce'});
 async function choose(file,selector){await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]});},file);await p.locator(selector).click();}
 // DOM drag events cover preview/undo races here; workspace.cjs exercises the native mouse drag.
 async function drag(source,target){await source.evaluate((node,target)=>{const dataTransfer=new DataTransfer();node.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));document.querySelector(target).dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));document.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer}));},target);}
 await choose(report,'#main-drop');await p.locator('#file-preview pre').waitFor();assert.equal(await p.locator('#file-preview pre').textContent(),'报告正文');
 await choose(data,'#wheel [data-relation=data]');await p.locator('#file-preview pre').filter({hasText:'not executable'}).waitFor();assert.equal(await p.locator('#file-preview script').count(),0);
 await p.locator('#wheel [data-relation=data]').click();assert.equal(await p.locator('#sector-drawer').count(),0);assert.equal(await p.locator('.file-row').count(),1);
 await drag(p.locator('.file-row .file-select'),'#relation-nav [data-filter=images]');
 await p.waitForFunction(()=>project.files.find(f=>f.name==='数据.csv').relation==='images');
 await p.locator('#toast-undo').click();await p.waitForFunction(()=>project.files.find(f=>f.name==='数据.csv').relation==='data');
 await p.locator('#all-files').click();
 await p.locator('#file-note').fill('统计原始数据');await p.locator('#next-unfilled').click();assert.equal(await p.locator('.editor-filename').textContent(),'报告.txt');
 await p.locator('#file-note').fill('阅读起点');assert.equal(await p.locator('#next-unfilled').isDisabled(),true);
 await choose(pic,'#wheel [data-relation=images]');await p.locator('#file-preview img').waitFor();await p.waitForFunction(()=>document.querySelector('#file-preview img')?.naturalWidth===1);
 await choose(pdf,'#wheel [data-relation=references]');await p.locator('#file-preview iframe').waitFor();await p.waitForTimeout(1000);
 const bounds=await p.locator('#file-preview iframe').boundingBox(),inspector=await p.locator('.inspector-scroll').boundingBox();assert.ok(bounds.y>=inspector.y&&bounds.y+bounds.height<=inspector.y+inspector.height,'new selection exposes preview');
 await p.screenshot({path:path.join(dir,'pdf-preview.png')});
 const cdp=await p.context().newCDPSession(p);const b=await p.locator('#wheel [data-relation=data]').boundingBox();const payload={items:[],files:[data],dragOperationsMask:1};
 for(const type of ['dragEnter','dragOver'])await cdp.send('Input.dispatchDragEvent',{type,x:b.x+b.width/2,y:b.y+b.height/3,data:payload});
 await p.locator('#drop-intent').waitFor();assert.match(await p.locator('#drop-intent').innerText(),/配套数据/);
 await p.screenshot({path:path.join(dir,'drag-intent.png')});
 await cdp.send('Input.dispatchDragEvent',{type:'drop',x:b.x+b.width/2,y:b.y+b.height/3,data:payload});
 await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('数据.csv'));assert.equal(await p.evaluate(()=>project.files.length),4);
 await p.locator('#all-files').click();await p.locator('.file-row').filter({hasText:'数据.csv'}).locator('.file-remove').click();await p.locator('#toast-undo').click();await p.waitForFunction(()=>project.files.length===4);
 // Search/status filters must also constrain the next-note action.
 await p.locator('.file-row').filter({hasText:'报告.txt'}).locator('.file-select').click();
 await p.locator('#search').fill('图片');await p.locator('#status-filter').selectOption('final');assert.equal(await p.locator('#next-unfilled').isDisabled(),true);
 await p.locator('#status-filter').selectOption('all');await p.locator('#only-unfilled').check();await p.locator('#next-unfilled').click();
 assert.equal(await p.locator('.editor-filename').textContent(),'图片.png');assert.equal(await p.locator('#search').inputValue(),'图片');assert.equal(await p.locator('#only-unfilled').isChecked(),true);
 await p.locator('#search').fill('');await p.locator('#only-unfilled').uncheck();
 // Slow reads from a previous selection must not overwrite the current preview.
 await p.evaluate(()=>{window.originalGetPreview=getFilePreview;getFilePreview=async file=>{if(file.name==='报告.txt')await new Promise(r=>setTimeout(r,450));return window.originalGetPreview(file);};});
 await p.locator('.file-row').filter({hasText:'报告.txt'}).locator('.file-select').click();
 await p.locator('.file-row').filter({hasText:'数据.csv'}).locator('.file-select').click();await p.waitForTimeout(600);
 assert.match(await p.locator('#file-preview pre').textContent(),/not executable/);await p.evaluate(()=>{getFilePreview=window.originalGetPreview;});
 // Replacing the main file needs confirmation and remains reversible.
 await drag(p.locator('.file-row').filter({hasText:'数据.csv'}).locator('.file-select'),'#relation-nav [data-filter=main]');
 await p.locator('#confirm-cancel').click();assert.equal(await p.evaluate(()=>project.files.find(f=>f.relation==='main').name),'报告.txt');
 await drag(p.locator('.file-row').filter({hasText:'数据.csv'}).locator('.file-select'),'#relation-nav [data-filter=main]');
 await p.locator('#confirm-ok').click();await p.waitForFunction(()=>project.files.find(f=>f.relation==='main').name==='数据.csv');
 await p.locator('#toast-undo').click();await p.waitForFunction(()=>project.files.find(f=>f.relation==='main').name==='报告.txt');assert.equal(await fs.readFile(data,'utf8'),'<script>not executable</script>\na,b');
 await p.waitForFunction(()=>document.querySelector('#toast').textContent==='已撤销上一步'&&!busy);
 await p.locator('#wheel [data-relation=images]').click();
 await drag(p.locator('.file-row').filter({hasText:'图片.png'}).locator('.file-select'),'#relation-nav [data-filter=main]');await p.locator('#confirm-ok').click();
 await p.waitForFunction(()=>document.querySelector('#main-icon img')?.naturalWidth===1);await p.locator('#toast-undo').click();
 await p.waitForFunction(()=>document.querySelector('#toast').textContent==='已撤销上一步'&&!busy);
 await p.locator('#settings').click();await p.locator('[data-preference=themeMode]').selectOption('dark');await p.locator('#settings-back').click();
 await p.locator('#wheel [data-relation=data]').click();await p.screenshot({path:path.join(dir,'interaction-dark.png')});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({result:'PASS',checks:['text image PDF preview','internal drag and undo','category list','continuous notes and filters','external drag feedback','duplicate names','remove undo','preview race guard','main replacement and thumbnail','dark appearance'],screenshots:dir}));
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
