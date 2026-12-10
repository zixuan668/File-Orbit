const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function run() {
  const root = path.resolve(__dirname, '..');
  const directory = await fs.mkdtemp(path.join(root, 'work/lifecycle-'));
  const dataDir = path.join(directory, 'user-data');
  const env = { ...process.env, FILE_ORBIT_TEST_STARTUP: 'ball', FILE_ORBIT_TEST_DATA: dataDir };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root], env });
  let closed = false;
  try {
    // Inspect the app from the main process: a crashed Playwright page target cannot be reused.
    const mainWindow = () => app.evaluate(async ({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html'));
      if (!win) return { window: false, ready: false, visible: false, crashed: false };
      const state = { window: true, visible: win.isVisible(), crashed: win.webContents.isCrashed(), ready: false };
      if (state.crashed) return state;
      try {
        // executeJavaScript never settles while a renderer is being torn down; bound it.
        state.ready = await Promise.race([
          win.webContents.executeJavaScript("document.body.dataset.ready === 'true'"),
          new Promise(resolve => setTimeout(() => resolve('timeout'), 800))
        ]) === true;
      } catch { state.ready = false; }
      return state;
    });
    const waitReady = async () => {
      for (let i = 0; i < 150; i++) { if ((await mainWindow()).ready) return true; await wait(100); }
      return false;
    };
    const crashMain = () => app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html'));
      if (!win) throw new Error('主窗口不存在');
      win.webContents.forcefullyCrashRenderer();
    });

    assert.equal(await waitReady(), true, '启动后渲染进程应就绪');
    assert.equal((await mainWindow()).visible, false);

    // 1) A crashed renderer reloads and becomes usable again instead of leaving a dead window.
    await crashMain();
    assert.equal(await waitReady(), true, '渲染进程崩溃后应自动恢复');
    assert.equal((await mainWindow()).crashed, false);

    // 2) Launching a second copy must raise the existing panel (not look like "it just quit").
    const second = await electron.launch({ args: [root], env, timeout: 6000 }).then(instance => instance).catch(() => null);
    if (second) await second.close().catch(() => {});
    let raised = false;
    for (let i = 0; i < 100; i++) { if ((await mainWindow()).visible) { raised = true; break; } await wait(100); }
    assert.equal(raised, true, '第二次启动应唤起已有面板');

    // 3) Quitting with a dead renderer must still finish (watchdog), never hang the process.
    await crashMain();
    const closedEvent = app.waitForEvent('close', { timeout: 15000 }).then(() => { closed = true; }).catch(() => {});
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await closedEvent;
    assert.equal(closed, true, '渲染进程崩溃后仍必须能退出');

    const log = await fs.readFile(path.join(dataDir, 'logs', 'main.log'), 'utf8');
    assert.match(log, /renderer gone/);
    assert.match(log, /(force quit|quitting)/);
    console.log(JSON.stringify({ result: 'PASS', checks: ['crashed renderer reloads and recovers', 'second launch raises the existing panel and exits', 'quit completes even with a dead renderer (watchdog)', 'crash and quit reasons written to logs/main.log'] }));
  } finally {
    if (!closed) await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await Promise.race([app.close(), wait(8000)]).catch(() => {});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
