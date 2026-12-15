const { getMain, getBall } = require('./helpers.cjs');
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const yauzl = require('yauzl');
function readManifest(filename) {
  return new Promise((resolve, reject) => yauzl.open(filename, { lazyEntries: true }, (error, zip) => {
    if (error) return reject(error);
    zip.on('error', reject);
    zip.on('entry', entry => {
      if (entry.fileName !== 'manifest.json') { zip.readEntry(); return; }
      zip.openReadStream(entry, (error, stream) => {
        if (error) return reject(error);
        const parts = []; stream.on('data', chunk => parts.push(chunk)); stream.on('error', reject);
        stream.on('end', () => { zip.close(); resolve(JSON.parse(Buffer.concat(parts))); });
      });
    }); zip.readEntry();
  }));
}
async function run() {
  const root = path.resolve(__dirname, '..');
  const directory = await fs.mkdtemp(path.join(root, 'work/floating-'));
  const env = { ...process.env, FILE_ORBIT_TEST_STARTUP: 'ball', FILE_ORBIT_TEST_DATA: path.join(directory, 'user-data') }; delete env.ELECTRON_RUN_AS_NODE;
  const names = ['主报告.txt', '数据一.csv', '数据二.csv', '图片示例.svg', '参考一.txt', '参考二.txt', '旧版.txt'];
  const sources = [];
  for (const name of names) { const filename = path.join(directory, name); await fs.writeFile(filename, name + '\n浮窗测试'); sources.push(filename); }
  let app = await electron.launch({ args: [root], env });
  try {
    let page = await getMain(app);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    await app.windows().find(window => window.url().endsWith('/ball.html')).locator('#ball').click();
    assert.equal(await page.locator('body').evaluate(body => body.classList.contains('is-floating')), true);
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html')).isAlwaysOnTop()), true);
    async function drop(files, relation) {
      const cdp = await page.context().newCDPSession(page);
      const wheel = await page.locator('#wheel').boundingBox();
      const offset = await page.evaluate(key=>{
        if(key==='main')return [.5,.5];
        const sector=catalog.sectors(project.categories).find(c=>c.id===key),xy=point(155,sector.angle);
        return xy.map(n=>n/440);
      },relation);
      const data = { items: [], files, dragOperationsMask: 1 };
      for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: wheel.x + wheel.width * offset[0], y: wheel.y + wheel.height * offset[1], data });
      await cdp.detach();
    }
    async function setDescriptionMode(mode) {
      await page.locator('#open-workspace').click();
      await page.waitForFunction(() => !document.body.classList.contains('is-floating'));
      await page.locator('#settings').click();
      await page.locator('.settings-nav a[href="#settings-collection"]').click();
      await page.locator('[data-preference="descriptionMode"]').selectOption(mode);
      await page.waitForFunction(expected => preferences.descriptionMode === expected, mode);
      await page.locator('.settings-nav a[href="#settings-floating"]').click();
      await page.locator('#try-floating').click();
      await page.waitForFunction(() => document.body.classList.contains('is-floating'));
    }
    assert.equal(await page.locator('#description-mode').count(), 0);
    assert.equal(await page.locator('.topbar').isVisible(), false);
    // Dragging the floating wheel moves the window smoothly without triggering sector clicks.
    const beforeDrag = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html')).getBounds());
    await page.mouse.move(200, 120); await page.mouse.down(); await page.mouse.move(230, 150); await page.mouse.up();
    await page.waitForTimeout(80);
    const afterDrag = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html')).getBounds());
    assert.ok(afterDrag.x !== beforeDrag.x || afterDrag.y !== beforeDrag.y, '拖动悬浮圆盘应平滑移动窗口');
    await drop([sources[0]], 'main');
    await page.locator('#main-name').filter({ hasText: names[0] }).waitFor();
    await drop([sources[1], sources[2]], 'data');
    await page.waitForFunction(() => project.files.length === 3);
    assert.equal(await page.locator('#modal').evaluate(dialog => dialog.open), false);
    await page.waitForFunction(()=>document.querySelector('#collection-status').textContent.includes('3 个未添加说明'));
    const fits = await page.locator('#open-workspace').evaluate(button => { const r = button.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; });
    assert.ok(fits, '浮窗主操作应完整可见');
    await page.screenshot({ path: path.join(root, 'work/悬浮窗-先收集.png') });
    await page.locator('#open-workspace').click();
    await page.waitForFunction(() => !document.body.classList.contains('is-floating'));
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html')).isAlwaysOnTop()), false);
    assert.equal(await page.locator('.editor-filename').textContent(), names[0]);
    for (let i = 0; i < 3; i++) {
      await page.locator('.file-row').filter({ hasText: names[i] }).click();
      await page.locator('#file-note').fill(`批量补充说明 ${i + 1}`);
    }
    await page.locator('#compact').click();
    await app.windows().find(window => window.url().endsWith('/ball.html')).locator('#ball').click();
    await page.waitForFunction(() => document.body.classList.contains('is-floating'));
    await setDescriptionMode('each');
    await drop([sources[3]], 'images');
    await page.locator('#quick-note').waitFor();
    assert.equal(await page.locator('.quick-note-file').textContent(), names[3]);
    await page.locator('#quick-note').fill('这张图用于报告第二页');
    await page.screenshot({ path: path.join(root, 'work/悬浮窗-即时说明.png') });
    await page.locator('#note-save').click();
    await page.waitForFunction(() => !document.querySelector('#modal').open);
    assert.equal(await page.evaluate(() => project.files.find(file => file.relation === 'images').note), '这张图用于报告第二页');
    await page.keyboard.press('Control+z');
    assert.equal(await page.evaluate(() => project.files.length), 4);
    assert.equal(await page.evaluate(() => project.files.find(file => file.relation === 'images').note), '');
    await page.locator('#open-workspace').click();
    await page.locator('#file-note').fill('这张图用于报告第二页');
    await page.locator('#compact').click();
    await app.windows().find(window => window.url().endsWith('/ball.html')).locator('#ball').click();
    await drop([sources[4], sources[5]], 'references');
    await page.locator('.quick-note-file').filter({ hasText: names[4] }).waitFor();
    await page.locator('#quick-note').fill('第一份参考的说明');
    await page.locator('#note-save').click();
    await page.locator('.quick-note-file').filter({ hasText: names[5] }).waitFor();
    await page.locator('#note-later').click();
    await page.waitForFunction(() => !document.querySelector('#modal').open);
    assert.ok((await page.locator('#collection-status').textContent()).includes('1 个未添加说明'));
    await drop([sources[3]], 'images');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('重复'));
    assert.equal(await page.locator('#modal').evaluate(dialog => dialog.open), false);
    await drop([sources[6]], 'versions');
    await page.locator('#quick-note').waitFor();
    await page.locator('#quick-note').fill('刚输入就关闭也保留');
    const closed = app.waitForEvent('close', { timeout: 10000 });
    await page.evaluate(() => window.orbit.invoke('request-exit')); await closed;
    app = await electron.launch({ args: [root], env }); page = await getMain(app);
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    assert.equal(await page.evaluate(() => preferences.descriptionMode), 'each');
    assert.equal(await page.evaluate(() => project.files.find(file => file.relation === 'versions').note), '刚输入就关闭也保留');
    await (await getBall(app)).locator('#ball').click();
    await page.waitForFunction(() => document.body.classList.contains('is-floating'));
    await page.locator('#open-workspace').click();
    assert.equal(await page.locator('.editor-filename').textContent(), names[5]);
    await page.locator('#file-note').fill('最后补充的参考说明');
    const destination = path.join(directory, '两种模式交付.zip');
    await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath }); }, destination);
    await page.locator('#export').click(); await page.locator('#reveal').waitFor({ state: 'visible' });
    const manifest = await readManifest(destination);
    assert.equal(manifest.files.length, 7); assert.ok(manifest.files.every(file => file.note));
    assert.equal(manifest.files.find(file => file.name === names[3]).note, '这张图用于报告第二页');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', checks: ['startup floating and native always-on-top', 'real batch drag in deferred mode', 'workspace retains files and notes', 'one-file description popup', 'batch description queue with skip', 'duplicate does not prompt', 'close while typing retains note', 'mode preferences survive restart', 'all notes present in exported ZIP'] }));
  } finally { await app.evaluate(({ app }) => app.exit(0)).catch(() => {}); await app.close().catch(() => {}); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
