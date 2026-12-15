const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { getMain, getBall } = require('./helpers.cjs');
const nativeMain = ({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html')).isVisible();
async function run() {
  const root = path.resolve(__dirname, '..');
  const directory = await fs.mkdtemp(path.join(root, 'work/background-'));
  const data = path.join(directory, 'user-data'); await fs.mkdir(data);
  // Existing users must also start with only the ball after upgrading.
  await fs.writeFile(path.join(data, 'preferences.json'), JSON.stringify({ windowMode: 'workspace', descriptionMode: 'each' }));
  const filename = path.join(directory, '后台测试.txt'); await fs.writeFile(filename, '原始文件');
  const env = { ...process.env, FILE_ORBIT_TEST_STARTUP: 'ball', FILE_ORBIT_TEST_DATA: data }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root], env });
  try {
    const page = await getMain(app), ball = await getBall(app);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    async function waitVisible(visible) {
      for (let i = 0; i < 60; i++) { if (await app.evaluate(nativeMain) === visible) return; await new Promise(resolve => setTimeout(resolve, 30)); }
      assert.equal(await app.evaluate(nativeMain), visible);
    }
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    const errors = []; page.on('pageerror', error => errors.push(error.message)); ball.on('pageerror', error => errors.push(error.message));
    const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(window => ({ title: window.getTitle(), visible: window.isVisible(), size: window.getSize(), frame: window.getNormalBounds(), top: window.isAlwaysOnTop(), color: window.getBackgroundColor(), resizable: window.isResizable() })));
    assert.equal(windows.filter(window => window.visible).length, 1);
    const orb = windows.find(window => window.title === 'File Orbit 悬浮球');
    assert.equal(orb.visible, true); assert.ok(orb.size.every(size => size >= 72 && size <= 80)); assert.equal(orb.top, true); assert.equal(orb.resizable, false);
    assert.equal(await app.evaluate(nativeMain), false);
    await ball.screenshot({ path: path.join(root, 'work/悬浮球.png'), omitBackground: true });
    const ballCdp = await ball.context().newCDPSession(ball);
    for (const type of ['dragEnter', 'dragOver', 'drop']) await ballCdp.send('Input.dispatchDragEvent', { type, x: 36, y: 36, data: { items: [], files: [filename], dragOperationsMask: 1 } });
    await ballCdp.detach();
    assert.equal(await app.evaluate(nativeMain), false);
    assert.equal(await page.evaluate(() => project.files.length), 0);
    // Dragging must move the native ball without opening the panel.
    await ball.mouse.move(36, 36); await ball.mouse.down(); await ball.mouse.move(47, 45); await ball.mouse.up();
    await ball.waitForFunction(() => !document.querySelector('#ball').classList.contains('dragging'));
    const moved = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.getTitle() === 'File Orbit 悬浮球').getBounds());
    assert.ok(moved.x !== orb.frame.x || moved.y !== orb.frame.y, '拖动后悬浮球应移动');
    assert.equal(await app.evaluate(nativeMain), false);
    await ball.locator('#ball').click();
    await page.waitForFunction(() => document.body.classList.contains('is-floating'));
    assert.equal(await app.evaluate(nativeMain), true);
    const cdp = await page.context().newCDPSession(page), center = await page.locator('#main-drop').boundingBox();
    for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: center.x + center.width / 2, y: center.y + center.height / 2, data: { items: [], files: [filename], dragOperationsMask: 1 } });
    await cdp.detach();
    await page.locator('#quick-note').waitFor(); await page.locator('#quick-note').fill('后台保留的说明');
    // Native X hides the panel and keeps the process and current description alive.
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html')).close());
    assert.equal(await app.evaluate(nativeMain), false); assert.equal(app.process().exitCode, null);
    await ball.locator('#ball').click(); await waitVisible(true);
    assert.equal(await page.locator('#quick-note').inputValue(), '后台保留的说明');
    await page.locator('#note-save').click(); await page.waitForFunction(() => !document.querySelector('#modal').open);
    // A second ball click collapses, and another click opens again.
    await ball.locator('#ball').click(); await waitVisible(false);
    await ball.locator('#ball').click(); await waitVisible(true);
    // Reverse an in-flight collapse. Neither the old completion nor its timeout may hide the panel.
    await page.waitForFunction(() => document.body.dataset.panel === 'open' &&
      !document.querySelector('.wheel-wrap').getAnimations().length);
    await ball.evaluate(() => window.floatingBall.invoke('activate'));
    await page.waitForFunction(() => document.body.dataset.panel === 'closing' &&
      document.querySelector('.wheel-wrap').getAnimations().some(a => a.transitionProperty === 'transform'));
    await ball.evaluate(() => window.floatingBall.invoke('activate'));
    await page.waitForFunction(() => document.body.dataset.panel === 'open');
    await page.waitForTimeout(650);
    assert.equal(await app.evaluate(nativeMain), true);
    assert.equal(await page.locator('.wheel-wrap').evaluate(el => getComputedStyle(el).opacity), '1');
    await page.locator('#open-workspace').click();
    const ballHidden = await app.evaluate(({ BrowserWindow }) => !BrowserWindow.getAllWindows().find(window => window.getTitle() === 'File Orbit 悬浮球').isVisible());
    assert.ok(ballHidden); assert.equal(await page.locator('#file-note').inputValue(), '后台保留的说明');
    await page.locator('#compact').click(); await waitVisible(false); assert.equal(await app.evaluate(nativeMain), false);
    // Inspect the real native context-menu actions without depending on OS menu coordinates.
    await app.evaluate(({ Menu }) => { Menu.prototype.popup = function () { global.__ballMenu = this; }; });
    await ball.locator('#ball').click({ button: 'right' });
    const labels = await app.evaluate(() => global.__ballMenu.items.map(item => item.label));
    assert.ok(labels.includes('展开拖放圆盘')); assert.ok(labels.includes('退出 File Orbit'));
    const closed = app.waitForEvent('close', { timeout: 10000 });
    await app.evaluate(() => global.__ballMenu.items.find(item => item.label === '退出 File Orbit').click()); await closed;
    const draft = JSON.parse(await fs.readFile(path.join(data, 'draft.json'), 'utf8'));
    assert.equal(draft.files[0].note, '后台保留的说明');
    const preferences = JSON.parse(await fs.readFile(path.join(data, 'preferences.json'), 'utf8'));
    assert.equal(preferences.descriptionMode, 'each'); assert.ok(Number.isFinite(preferences.ballPosition.x));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', checks: ['startup only shows transparent floating ball', 'native dragging without accidental expansion', 'click to open and collapse', 'real file drag after expansion', 'native X stays in background', 'workspace collapses to ball', 'native right-click exit stops process', 'draft and ball position saved'] }));
  } finally { await app.evaluate(({ app }) => app.exit(0)).catch(() => {}); await app.close().catch(() => {}); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
