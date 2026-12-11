const {_electron:electron}=require('playwright');
const {getMain,getBall}=require('./helpers.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),dir=await fs.mkdtemp(path.join(root,'work/floating-experience-'));
 const main=path.join(dir,'报告.txt'),data=path.join(dir,'数据.csv');await fs.writeFile(main,'报告');await fs.writeFile(data,'a,b');
 const env={...process.env,FILE_ORBIT_TEST_DATA:path.join(dir,'profile')};delete env.ELECTRON_RUN_AS_NODE;
 const app=await electron.launch({args:[root],env}),errors=[];
 try{
  const p=await getMain(app),ball=await getBall(app);p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));ball.on('pageerror',e=>errors.push(e.message));
  const visible=()=>app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html')).isVisible());
  const waitHidden=()=>app.evaluate(async({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html')),deadline=Date.now()+18000;while(w.isVisible()){if(Date.now()>deadline)throw new Error('window did not hide');await new Promise(r=>setTimeout(r,100));}});
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},main);await p.locator('#main-drop').click();
  await p.locator('#settings').click();await p.locator('.settings-nav a[href="#settings-floating"]').click();
  await p.locator('[data-preference=ballSnap]').check();await p.waitForFunction(()=>preferences.ballSnap===true);
  assert.equal(await p.locator('[data-preference=floatingAutoHide]').isChecked(),false);assert.equal(await p.locator('[data-preference=ballDragExpand]').isChecked(),true);
  await p.locator('#settings-back').click();await p.locator('#compact').click();
  // Real ball IPC and native window bounds, without changing the user's cursor.
  await ball.evaluate(async()=>{await window.floatingBall.invoke('drag-start',{x:100,y:100});await window.floatingBall.invoke('drag-move',{x:160,y:120});await window.floatingBall.invoke('drag-end');});
  assert.equal(await app.evaluate(({BrowserWindow,screen})=>{const b=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/ball.html')).getBounds(),a=screen.getDisplayMatching(b).workArea;return Math.min(Math.abs(b.x-a.x-6),Math.abs(b.x+b.width-(a.x+a.width-6)))<2;}),true);
  const cdp=await ball.context().newCDPSession(ball),payload={items:[],files:[data],dragOperationsMask:1};
  for(const type of ['dragEnter','dragOver'])await cdp.send('Input.dispatchDragEvent',{type,x:36,y:36,data:payload});
  await p.waitForFunction(()=>preferences.windowMode==='floating'&&!document.hidden);
  const panel=await p.context().newCDPSession(p),b=await p.locator('#wheel [data-relation=data]').boundingBox();
  for(const type of ['dragEnter','dragOver','drop'])await panel.send('Input.dispatchDragEvent',{type,x:b.x+b.width/2,y:b.y+b.height/3,data:payload});
  await p.waitForFunction(()=>project.files.some(f=>f.name==='数据.csv'));
  await waitHidden();assert.equal(await p.evaluate(()=>project.files.length),2);
  await ball.locator('#ball').click();await p.locator('#open-workspace').click();
  await p.locator('#settings').click();await p.locator('.settings-nav a[href="#settings-floating"]').click();
  await p.locator('[data-preference=ballDragExpand]').uncheck();await p.waitForFunction(()=>preferences.ballDragExpand===false);await p.locator('[data-preference=floatingAutoHide]').check();await p.waitForFunction(()=>preferences.floatingAutoHide===true);
  await p.locator('#settings-back').click();await p.locator('#compact').click();
  await cdp.send('Input.dispatchDragEvent',{type:'dragCancel',x:36,y:36,data:payload});await ball.locator('#ball').dispatchEvent('dragleave');
  for(const type of ['dragEnter','dragOver'])await cdp.send('Input.dispatchDragEvent',{type,x:36,y:36,data:payload});
  await p.waitForTimeout(600);assert.equal(await visible(),false);
  await cdp.send('Input.dispatchDragEvent',{type:'dragCancel',x:36,y:36,data:payload});await ball.locator('#ball').dispatchEvent('dragleave');
  await ball.locator('#ball').click();await p.waitForFunction(()=>preferences.windowMode==='floating'&&!document.hidden);
  // Wait through a real idle interval while a native picker is pending.
  await app.evaluate(({dialog})=>{dialog.showOpenDialog=()=>new Promise(resolve=>{global.resolvePicker=resolve;});});
  await p.locator('#wheel [data-relation=versions]').click();await p.waitForFunction(()=>pendingNativeDialogs===1);await p.waitForTimeout(16000);assert.equal(await visible(),true);
  await app.evaluate(()=>global.resolvePicker({canceled:true,filePaths:[]}));await p.waitForFunction(()=>pendingNativeDialogs===0);
  await waitHidden();
  const saved=JSON.parse(await fs.readFile(path.join(dir,'profile/preferences.json'),'utf8'));
  assert.equal(saved.ballSnap,true);assert.equal(saved.floatingAutoHide,true);assert.equal(saved.ballDragExpand,false);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS',checks:['native edge snap','OS file drag over ball expands panel','collection returns to ball','auto-expand preference','15-second idle collapse','native dialog prevents idle collapse','settings saved'],dir}));
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(error=>{console.error(error);process.exitCode=1;});
