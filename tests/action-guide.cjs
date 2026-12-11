const {_electron:electron}=require('playwright');
const {getRawMain}=require('./helpers.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),dir=await fs.mkdtemp(path.join(root,'work/action-guide-'));
 const env={...process.env,FILE_ORBIT_TEST_DATA:path.join(dir,'data')};delete env.ELECTRON_RUN_AS_NODE;
 const main=path.join(dir,'报告.txt'),data=path.join(dir,'数据.csv');await fs.writeFile(main,'报告');await fs.writeFile(data,'a,b');
 let app=await electron.launch({args:[root],env});const errors=[];
 try {
  let p=await getRawMain(app);p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
  await p.locator('#guide-invite-start').waitFor({state:'visible'});
  assert.equal(await p.locator('#action-tour').isVisible(),false);
  await p.locator('#guide-invite-start').click();
  await p.locator('#action-tour').waitFor({state:'visible'});
  assert.equal(await p.locator('#modal').evaluate(el=>el.open),false);
  assert.equal(await p.locator('#guide-next').isDisabled(),true);
  await p.screenshot({path:path.join(dir,'01-start.png')});
  // Cancelling a real file picker must not complete the step.
  await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:true,filePaths:[]});});
  await p.locator('#main-drop').click();assert.equal(await p.locator('#guide-next').isDisabled(),true);
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},main);
  await p.locator('#main-drop').click();await p.waitForFunction(()=>!document.querySelector('#guide-next').disabled);
  await p.locator('#guide-next').click();
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},data);
  await p.locator('#add-file').click();await p.locator('[data-add=data]').click();
  await p.waitForFunction(()=>!document.querySelector('#guide-next').disabled);
  await p.locator('#guide-next').click();await p.locator('#file-note').fill('第三章的原始数据');
  await p.waitForFunction(()=>!document.querySelector('#guide-next').disabled);
  await p.screenshot({path:path.join(dir,'02-note.png')});
  await p.locator('#guide-next').click();await p.locator('#file-status [data-status=draft]').click();
  await p.waitForFunction(()=>!document.querySelector('#guide-next').disabled);await p.locator('#guide-next').click();
  await p.locator('#project-title').fill('课程交付');await p.waitForFunction(()=>!document.querySelector('#guide-next').disabled);
  await p.locator('#guide-next').click();await p.locator('#check-handoff').click();
  await p.locator('#check-close').waitFor();await p.locator('#action-tour').waitFor({state:'hidden'});
  await p.locator('#check-close').click();await p.locator('#action-tour').waitFor({state:'visible'});
  await p.locator('#guide-next').click();await p.locator('#preview').click();
  await p.locator('iframe').waitFor();await p.locator('#action-tour').waitFor({state:'hidden'});
  await p.locator('#modal-close').click();await p.locator('#action-tour').waitFor({state:'visible'});
  await p.locator('#guide-next').click();assert.match(await p.locator('#tour-title').innerText(),/导出/);
  await p.locator('#guide-next').click();await p.waitForFunction(()=>preferences.onboardingVersion===9);
  assert.equal(await p.evaluate(()=>project.files.length),2);
  // Reopening retains files, works in list view, and allows skipping and exiting.
  await p.locator('#settings').click();await p.locator('[data-preference=layout]').selectOption('list');await p.locator('#settings-back').click();
  await p.locator('#help').click();await p.locator('#help-start-tour').click();await p.locator('#action-tour').waitFor({state:'visible'});
  assert.equal(await p.locator('#list-edit-main').isVisible(),true);
  await p.locator('#tour-pass').click();await p.locator('#guide-prev').click();
  await p.keyboard.press('Escape');await p.locator('#action-tour').waitFor({state:'hidden'});
  const closed=app.waitForEvent('close');await p.evaluate(()=>window.orbit.invoke('request-exit'));await closed;
  app=await electron.launch({args:[root],env});p=await getRawMain(app);await p.locator('body[data-ready=true]').waitFor({state:'attached'});
  await p.waitForTimeout(500);assert.equal(await p.locator('#action-tour').isVisible(),false);
  assert.equal(await p.evaluate(()=>project.files.length),2);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS',checks:['actual actions complete steps','cancel stays on step','modal handoff','existing draft and list view','skip/back/Escape','restart persistence'],screenshots:dir}));
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
