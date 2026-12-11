const {_electron:electron}=require('playwright');
const {getMain,getBall,getPicker}=require('./helpers.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),dir=await fs.mkdtemp(path.join(root,'work/help-settings-'));
 const env={...process.env,FILE_ORBIT_TEST_DATA:path.join(dir,'data')};delete env.ELECTRON_RUN_AS_NODE;
 let app=await electron.launch({args:[root],env});const errors=[];
 try{
  let p=await getMain(app);await p.emulateMedia({reducedMotion:'reduce'});p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
  await p.locator('#help').click();await p.locator('#help-page').waitFor();
  assert.equal(await p.locator('#action-tour').isVisible(),false);
  assert.equal(await p.locator('.help-question').count(),16);
  await p.screenshot({path:path.join(dir,'help.png')});
  await p.locator('#help-search').fill('云端');assert.equal(await p.locator('.help-question').count(),1);
  assert.match(await p.locator('#help-results').innerText(),/局域网/);
  await p.locator('#help-search').fill('不存在的问题123');assert.equal(await p.locator('#help-empty').isVisible(),true);
  await p.locator('#help-start-tour').click();await p.locator('#action-tour').waitFor();assert.equal(await p.locator('#help-page').isVisible(),false);
  await p.locator('#guide-skip').click();await p.locator('#settings').click();
  assert.equal(await p.locator('#settings-page .settings-section:visible').count(),1);
  assert.equal(await p.locator('#settings-page small,.settings-nav-foot,.wheel-preview-note').count(),0);
  assert.equal(await p.locator('[data-accent]').count(),8);
  for(const accent of ['violet','blue','green','graphite','rose','amber','teal','indigo']){
   await p.locator(`[data-accent=${accent}]`).click();await p.waitForFunction(v=>preferences.accent===v,accent);
   assert.equal(await p.locator(`[data-accent=${accent}]`).getAttribute('aria-pressed'),'true');
   const ball=await getBall(app);await ball.waitForFunction(v=>currentAccent===v,accent);
  }
  await p.locator('[data-preference=themeMode]').selectOption('dark');await p.waitForFunction(()=>preferences.themeMode==='dark');
  await p.screenshot({path:path.join(dir,'appearance-dark.png')});
  await p.locator('[data-preference=themeMode]').selectOption('light');await p.waitForFunction(()=>preferences.themeMode==='light');
  await p.locator('.settings-nav a[href="#settings-floating"]').click();
  assert.equal(await p.locator('#settings-categories').isVisible(),false);
  await p.locator('[data-preference=floatingSize]').selectOption('small');await p.waitForFunction(()=>preferences.floatingSize==='small');
  await p.locator('[data-preference=ballOpacity]').fill('80');await p.locator('[data-preference=ballOpacity]').dispatchEvent('change');await p.waitForFunction(()=>preferences.ballOpacity===.8);
  await p.screenshot({path:path.join(dir,'floating-settings.png')});
  await p.locator('.settings-nav a[href="#settings-categories"]').click();await p.locator('[data-category-label=data]').fill('实验数据');await p.locator('[data-category-label=data]').press('Tab');await p.waitForFunction(()=>preferences.categoryLabels.data==='实验数据');
  await p.screenshot({path:path.join(dir,'categories.png')});
  await p.locator('.settings-nav a[href="#settings-storage"]').click();await p.locator('#settings-help').click();
  assert.match(await p.locator('#help-results').innerText(),/保存项目/);await p.locator('#help-back').click();assert.equal(await p.locator('#settings-storage').isVisible(),true);
  await p.locator('.settings-nav a[href="#settings-appearance"]').click();
  await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html'));w.setBounds({width:720,height:780});});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:path.join(dir,'narrow.png')});
  await p.locator('.settings-nav a[href="#settings-floating"]').click();await p.locator('#try-floating').click();await p.waitForFunction(()=>document.body.classList.contains('is-floating'));
  assert.equal(await p.locator('#settings-page').isVisible(),false);
  await p.evaluate(()=>window.orbit.invoke('open-picker',[]));const picker=await getPicker(app);await picker.waitForFunction(()=>currentAccent==='indigo');
  await picker.keyboard.press('Escape');
  const closed=app.waitForEvent('close');await p.evaluate(()=>window.orbit.invoke('request-exit'));await closed;
  app=await electron.launch({args:[root],env});p=await getMain(app);
  assert.equal(await p.evaluate(()=>preferences.accent),'indigo');assert.equal(await p.evaluate(()=>preferences.ballOpacity),.8);
  assert.equal(await p.evaluate(()=>preferences.categoryLabels.data),'实验数据');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS',checks:['help search and guide entry','six settings pages','eight colors across windows','category persistence','floating preview','dark and narrow layout','restart'],screenshots:dir}));
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
