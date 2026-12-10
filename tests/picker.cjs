const { getMain, getPicker } = require('./helpers.cjs');
const { _electron: electron } = require('playwright');
const { execFile } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { POWERSHELL } = require('../src/selection.cjs');
const nativeWindow = ({ BrowserWindow, screen }) => {
  const win = BrowserWindow.getAllWindows().find(window => window.getTitle() === 'File Orbit 放入位置');
  if (!win) return null;
  return {
    bounds: win.getBounds(),
    visible: win.isVisible(),
    top: win.isAlwaysOnTop(),
    resizable: win.isResizable(),
    hwnd: win.getNativeWindowHandle().readBigUInt64LE(0).toString(),
    scale: screen.getDisplayMatching(win.getBounds()).scaleFactor
  };
};
// Windows window regions are physical pixels; prove the shaped disc covers the whole window.
function windowRegion(hwnd) {
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Win32 -Name Rgn -MemberDefinition @'
[DllImport("user32.dll")] public static extern int GetWindowRgn(IntPtr hWnd, IntPtr hRgn);
[DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int x1, int y1, int x2, int y2);
[DllImport("gdi32.dll")] public static extern int GetRgnBox(IntPtr hRgn, out RECT rect);
[DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr hObject);
public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
'@
$handle = [IntPtr]::new([int64]${hwnd})
$region = [Win32.Rgn]::CreateRectRgn(0, 0, 0, 0)
$type = [Win32.Rgn]::GetWindowRgn($handle, $region)
$rect = New-Object Win32.Rgn+RECT
[void][Win32.Rgn]::GetRgnBox($region, [ref]$rect)
[void][Win32.Rgn]::DeleteObject($region)
Write-Output ("{0},{1},{2},{3},{4}" -f $type, $rect.Left, $rect.Top, $rect.Right, $rect.Bottom)
`;
  return new Promise(resolve => {
    execFile(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 20000, encoding: 'utf8' }, (error, stdout) => {
      if (error) return resolve({ error: error.message });
      const [type, left, top, right, bottom] = String(stdout).trim().split(',').map(Number);
      resolve({ type, left, top, right, bottom });
    });
  });
}
async function run() {
  const root = path.resolve(__dirname, '..');
  const directory = await fs.mkdtemp(path.join(root, 'work/picker-'));
  const env = { ...process.env, FILE_ORBIT_TEST_STARTUP: 'ball', FILE_ORBIT_TEST_DATA: path.join(directory, 'user-data') };
  delete env.ELECTRON_RUN_AS_NODE;
  const mainFile = path.join(directory, '选题报告.txt');
  const dataFile = path.join(directory, '访谈记录.csv');
  const imageFile = path.join(directory, '示意图.png');
  await fs.writeFile(mainFile, '报告正文\n');
  await fs.writeFile(dataFile, '问题,回答\n1,2\n');
  await fs.writeFile(imageFile, 'png');
  const app = await electron.launch({ args: [root], env });
  try {
    const page = await getMain(app);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    const pickerVisible = () => app.evaluate(nativeWindow).then(window => !!window?.visible);
    const waitPicker = async visible => {
      for (let i = 0; i < 100; i++) { if (await pickerVisible() === visible) return true; await new Promise(resolve => setTimeout(resolve, 40)); }
      return await pickerVisible() === visible;
    };
    const mainVisible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().endsWith('/index.html')).isVisible());

    // Ctrl+1 path (exposed as open-picker): the wheel appears with the captured selection only.
    await page.evaluate(file => window.orbit.invoke('open-picker', [file]), mainFile);
    const picker = await getPicker(app);
    picker.on('pageerror', error => errors.push(error.message));
    await picker.locator('#main-name').filter({ hasText: '选题报告.txt' }).waitFor();
    assert.ok(await waitPicker(true));
    for (const selector of ['.topbar', '#file-list', '.inspector', '.floating-footer', '#description-mode', '#assign-banner', '#project-title']) {
      assert.equal(await picker.locator(selector).count(), 0, `圆形放入面板不应包含 ${selector}`);
    }
    assert.equal(await picker.locator('#wheel .sector').count(), 4);
    assert.equal(await picker.locator('#main-drop').count(), 1);
    const native = await app.evaluate(nativeWindow);
    assert.ok(Math.abs(native.bounds.width - 420) <= 3 && Math.abs(native.bounds.height - 420) <= 3, `圆形放入面板应保持约 420×420，实际 ${native.bounds.width}×${native.bounds.height}`);
    assert.equal(native.top, true);
    assert.equal(native.resizable, false);
    const region = await windowRegion(native.hwnd);
    const physical = Math.round(native.bounds.width * native.scale);
    assert.ok(region.type > 0, `圆形窗口应有原生区域，实际 ${JSON.stringify(region)}`);
    assert.ok(region.left <= 2 && region.top <= 2 && region.right >= physical - 6 && region.bottom >= physical - 6, `圆形窗口区域应铺满 ${physical}px 窗口，实际 ${JSON.stringify(region)}`);
    assert.equal(await mainVisible(), false);
    await picker.screenshot({ path: path.join(root, 'work/圆形放入面板.png'), omitBackground: true });

    // Center = main file: the item is added, the wheel closes, the workspace stays hidden.
    await picker.locator('#main-drop').click();
    await page.waitForFunction(() => project.files.length === 1 && project.files[0].relation === 'main');
    assert.ok(await waitPicker(false));
    assert.equal(await page.evaluate(() => project.title), '选题报告');
    assert.equal(await mainVisible(), false);
    assert.equal(await page.locator('#main-name').textContent(), '选题报告.txt');

    // Even in "每次拖入后填写说明" mode, the shortcut path never opens an invisible modal.
    await page.evaluate(() => window.orbit.invoke('set-description-mode', 'each'));
    await page.evaluate(file => window.orbit.invoke('open-picker', [file]), dataFile);
    await picker.locator('#main-name').filter({ hasText: '访谈记录.csv' }).waitFor();
    assert.equal(await picker.locator('.file-row').count(), 0);
    await picker.locator('#wheel [data-relation="data"]').click();
    await page.waitForFunction(() => project.files.some(file => file.relation === 'data'));
    assert.equal(await page.evaluate(() => document.querySelector('#modal').open), false);
    assert.ok(await waitPicker(false));

    // Captured files can also be dragged straight onto a sector; counts shown come from the project.
    await page.evaluate(file => window.orbit.invoke('open-picker', [file]), imageFile);
    await picker.locator('#main-name').filter({ hasText: '示意图.png' }).waitFor();
    assert.ok((await picker.locator('.sector.data ~ .sector-sub').textContent()).includes('1'));
    const wheel = await picker.locator('#wheel').boundingBox();
    const cdp = await picker.context().newCDPSession(picker);
    const data = { items: [], files: [imageFile], dragOperationsMask: 1 };
    for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: wheel.x + wheel.width * .85, y: wheel.y + wheel.height * .5, data });
    await cdp.detach();
    await page.waitForFunction(() => project.files.some(file => file.relation === 'images'));
    assert.ok(await waitPicker(false));
    assert.equal(await picker.locator('.sector.images ~ .sector-sub').count(), 1);

    // Duplicates are reported in the wheel instead of silently duplicating the item.
    await page.evaluate(file => window.orbit.invoke('open-picker', [file]), dataFile);
    await picker.locator('#main-name').filter({ hasText: '访谈记录.csv' }).waitFor();
    await picker.locator('#wheel [data-relation="data"]').click();
    await picker.locator('#main-name').filter({ hasText: '已在项目中' }).waitFor();
    assert.equal(await page.evaluate(() => project.files.length), 3);
    assert.ok(await waitPicker(true));

    // Esc dismisses the wheel without touching the project.
    await picker.keyboard.press('Escape');
    assert.ok(await waitPicker(false));
    assert.equal(await page.evaluate(() => project.files.length), 3);

    // An empty capture still opens the wheel, accepts clicks to pick files, and Esc dismisses it.
    await page.evaluate(() => window.orbit.invoke('open-picker', []));
    await picker.locator('#main-name').filter({ hasText: '拖入文件' }).waitFor();
    const extraFile = path.join(directory, '补充参考.txt');
    await fs.writeFile(extraFile, '空面板点击放入测试');
    await app.evaluate(({ dialog }, fp) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [fp] }); }, extraFile);
    await picker.locator('#wheel [data-relation="references"]').click();
    await page.waitForFunction(() => project.files.some(file => file.relation === 'references'));
    assert.ok(await waitPicker(false));

    await page.evaluate(() => window.orbit.invoke('open-picker', []));
    await picker.locator('#main-name').filter({ hasText: '拖入文件' }).waitFor();
    await picker.keyboard.press('Escape');
    assert.ok(await waitPicker(false));

    // The draft persisted by the picker path survives a restart.
    await page.waitForFunction(() => document.querySelector('#draft-state').textContent.includes('已自动保存'));
    const draft = JSON.parse(await fs.readFile(path.join(directory, 'user-data/draft.json'), 'utf8'));
    assert.deepEqual(draft.files.map(file => file.relation).sort(), ['data', 'images', 'main', 'references']);
    assert.ok(draft.files.every(file => file.note === ''));
    const closed = app.waitForEvent('close', { timeout: 10000 });
    await page.evaluate(() => window.orbit.invoke('request-exit'));
    await closed;
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', checks: ['wheel-only popup has no workspace chrome', 'native 420x420 frameless always-on-top picker', 'center assigns the main file and closes', 'sector click assigns without opening the workspace', 'no invisible note modal in each-mode', 'real file drop onto a sector', 'live per-sector counts', 'duplicate reported in the wheel', 'Esc dismisses without changes', 'empty capture still accepts drops', 'draft persisted for restart'], screenshot: path.join(root, 'work/圆形放入面板.png') }));
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await app.close().catch(() => {});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
