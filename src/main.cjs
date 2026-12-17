const { app, BrowserWindow, ipcMain, dialog, shell, globalShortcut, nativeImage, Menu, screen, Tray, clipboard } = require('electron');
const path = require('node:path');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const { RELATIONS, deliveryProject, assignArchivePaths, validateProject, inspectPaths, inspectSmartPaths, inspectRelink, preflight, exportBundle, peekBundleManifest, importBundleZip, makeReadme, cleanName } = require('./core.cjs');
const { getSelectedPaths, startSelectionDaemon, stopSelectionDaemon } = require('./selection.cjs');
const { ShareManager } = require('./share.cjs');

if (process.env.FILE_ORBIT_TEST_DATA) app.setPath('userData', process.env.FILE_ORBIT_TEST_DATA);
const shares = new ShareManager(path.join(app.getPath('userData'), 'shares'));
// 引导内容的版本号。引导结构发生实质变化时递增，老用户升级后会重新看到新版引导。
const GUIDE_VERSION = 9;
const C=require('./categories.js');
let activeCategories, activeTitle='';
const DEFAULT_CATEGORY_LABELS = { data: '配套数据', images: '插图素材', references: '参考来源', versions: '历史版本' };
const DEFAULT_CATEGORY_ORDER = ['data', 'images', 'references', 'versions'];
const DEFAULT_SHORTCUTS = { capture: 'CommandOrControl+1', captureAlt: 'CommandOrControl+7', panel: 'CommandOrControl+Alt+O', save: 'CommandOrControl+S', undo: 'CommandOrControl+Z' };
const SHORTCUT_KEYS = Object.keys(DEFAULT_SHORTCUTS);
function isValidAccelerator(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || value.length > 60) return false;
  const parts = value.split('+');
  if (parts.length < 2) return false;
  const key = parts.pop();
  if (new Set(parts).size !== parts.length) return false;
  if (!parts.every(mod => ['CommandOrControl', 'Command', 'Control', 'Alt', 'Shift', 'Super'].includes(mod))) return false;
  return /^(?:[A-Z0-9]|F(?:[1-9]|1[0-2])|Space|Tab|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Up|Down|Left|Right|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backslash|Minus|Equal|Backquote)$/.test(key);
}
function normalizeShortcuts(value) {
  const result = { ...DEFAULT_SHORTCUTS };
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of SHORTCUT_KEYS) if (isValidAccelerator(value[key])) result[key] = value[key];
  }
  return result;
}
function normalizeCategoryLabels(value) {
  const result = { ...DEFAULT_CATEGORY_LABELS };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const key of DEFAULT_CATEGORY_ORDER) {
    if (typeof value[key] === 'string' && value[key].trim() && value[key].trim().length <= 12) result[key] = value[key].trim();
  }
  return result;
}
function normalizeCategoryOrder(value) {
  return Array.isArray(value) && value.length === 4 && new Set(value).size === 4 && value.every(key => DEFAULT_CATEGORY_ORDER.includes(key)) ? [...value] : [...DEFAULT_CATEGORY_ORDER];
}
let win, busy = false, draftQueue = Promise.resolve(), settingsQueue = Promise.resolve(), closeReady = false;
let preferences = { categories:C.defaults, personalCategories:[], closeAction:'ball', afterExport:'select', rememberExport:true, numberExports:true, exportDirectory:'', lastExportDirectory:'', windowMode: 'floating', descriptionMode: 'later', layout: 'orbit', accent: 'violet', themeMode: 'system', density: 'standard', reduceMotion: false, floatingSize: 'medium', floatingOnTop: true, ballSnap: false, floatingAutoHide: false, ballDragExpand: true, ballOpacity: 1, startupMode: 'workspace', showMetadata: true, defaultIncludeHistory: true, compressionMode: 'smart', onboardingSeen: false, onboardingVersion: 0, categoryLabels: { ...DEFAULT_CATEGORY_LABELS }, categoryOrder: [...DEFAULT_CATEGORY_ORDER], shortcuts: { ...DEFAULT_SHORTCUTS }, recentProjects: [] };
const booleanPreferences = ['rememberExport','numberExports','floatingOnTop','showMetadata','defaultIncludeHistory','onboardingSeen','ballSnap','floatingAutoHide','ballDragExpand','reduceMotion'];
function ballAppearance() {
  const { accent, themeMode, ballDragExpand, reduceMotion } = preferences;
  return { accent, themeMode, ballDragExpand, reduceMotion, summary:activeTitle+' · '+Object.values(pickerCounts).reduce((a,b)=>a+b,0)+' 个文件' };
}
let workspaceBounds = null, floatingBounds = null;
let ballWindow, tray, dragOrigin = null, exitRequested = false;
let activeExportAbort = null, watchTimer = null, watchedFiles = [], watchChecking = false, lastWatchSignature = '', watchDebounce = null;
const fileWatchers = new Map();
const exportedPaths = new Set();
const empty = () => ({ version: 1, title: '未命名交付包', description: '', files: [] });
let logFile = null;
// Written synchronously: a crash/exit line must be on disk even if the process dies right after.
function logEvent(message) {
  try {
    if (!logFile) {
      logFile = path.join(app.getPath('userData'), 'logs', 'main.log');
      fsSync.mkdirSync(path.dirname(logFile), { recursive: true });
      try { if (fsSync.statSync(logFile).size > 512 * 1024) fsSync.renameSync(logFile, logFile.replace(/\.log$/, '.old.log')); } catch {}
    }
    fsSync.appendFileSync(logFile, `${new Date().toISOString()} ${message}\n`, 'utf8');
  } catch {}
}
function safeSend(window, channel, payload) {
  try {
    if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return false;
    window.webContents.send(channel, payload);
    return true;
  } catch (error) { logEvent(`send ${channel} failed: ${error.message}`); return false; }
}
function forceQuit(reason) {
  closeReady = true;
  exitRequested = true;
  clearInterval(watchTimer);
  closeFileWatchers();
  stopSelectionDaemon();
  logEvent(`force quit: ${reason}`);
  shares.closeAll().finally(() => app.exit(0));
}
// A crashed renderer must never leave the process unable to quit or a dead UI behind.
function guardRenderer(window, label) {
  if (!window || window.isDestroyed()) return;
  const reloads = [];
  window.webContents.on('render-process-gone', (_event, details) => {
    logEvent(`${label} renderer gone (${details.reason}, exit ${details.exitCode})`);
    if (closeReady || exitRequested) { forceQuit(`${label} renderer died while quitting`); return; }
    if (details.reason === 'clean-exit') return;
    const now = Date.now();
    while (reloads.length && now - reloads[0] > 60000) reloads.shift();
    if (reloads.length >= 3) { logEvent(`${label} renderer crashed 3 times in a minute; staying down`); return; }
    reloads.push(now);
    logEvent(`${label} renderer reloading (attempt ${reloads.length})`);
    try { window.webContents.reload(); } catch (error) { logEvent(`${label} reload failed: ${error.message}`); }
  });
  window.webContents.on('unresponsive', () => logEvent(`${label} renderer unresponsive`));
}
process.on('uncaughtException', error => { logEvent(`uncaughtException: ${error?.stack || error}`); });
process.on('unhandledRejection', reason => { logEvent(`unhandledRejection: ${reason?.stack || reason}`); });
function handle(name, fn) {
  ipcMain.handle(name, async (event, ...args) => {
    if (!win || event.sender !== win.webContents) return { ok: false, error: '无效的请求来源。' };
    try { return { ok: true, value: await fn(...args) }; }
    catch (error) { return { ok: false, error: error.message || '操作未完成，请重试。' }; }
  });
}
async function atomicJson(destination, value) {
  const temporary = `${destination}.${process.pid}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(temporary, destination);
}
function savePreferences() {
  const snapshot = { ...preferences, recentProjects: Array.isArray(preferences.recentProjects) ? preferences.recentProjects.slice(0, 8) : [] };
  settingsQueue = settingsQueue.catch(() => {}).then(() => atomicJson(path.join(app.getPath('userData'), 'preferences.json'), snapshot));
  return settingsQueue;
}
async function recordRecentProject(filePath, title) {
  if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) return;
  const resolved = path.resolve(filePath);
  const entry = { path: resolved, title: String(title || path.basename(resolved, path.extname(resolved))).slice(0, 120), updatedAt: new Date().toISOString() };
  const rest = (Array.isArray(preferences.recentProjects) ? preferences.recentProjects : []).filter(item => item && typeof item.path === 'string' && path.resolve(item.path).toLowerCase() !== resolved.toLowerCase());
  preferences.recentProjects = [entry, ...rest].slice(0, 8);
  await savePreferences();
  safeSend(win, 'preferences-changed', { ...preferences });
}
async function removeRecentProject(filePath) {
  if (typeof filePath !== 'string') return;
  const resolved = path.resolve(filePath).toLowerCase();
  preferences.recentProjects = (Array.isArray(preferences.recentProjects) ? preferences.recentProjects : []).filter(item => item && typeof item.path === 'string' && path.resolve(item.path).toLowerCase() !== resolved);
  await savePreferences();
  safeSend(win, 'preferences-changed', { ...preferences });
}
function closeFileWatchers() {
  clearTimeout(watchDebounce);
  watchDebounce = null;
  for (const watcher of fileWatchers.values()) {
    try { watcher.close(); } catch {}
  }
  fileWatchers.clear();
}
function scheduleWatchedCheck() {
  clearTimeout(watchDebounce);
  watchDebounce = setTimeout(() => { checkWatchedFiles().catch(() => {}); }, 350);
  watchDebounce.unref?.();
}
function setWatchedProject(project) {
  const nextCategories=project?.categories||preferences.categories;
  const changedCategories=JSON.stringify(activeCategories)!==JSON.stringify(nextCategories);
  activeCategories=nextCategories;
  if(changedCategories&&pickerWindow?.isVisible()&&!assignRequest)safeSend(pickerWindow,'picker-context',pickerState());
  activeTitle=project?.title||'未命名交付包';
  safeSend(ballWindow,'accent-changed',ballAppearance());
  watchedFiles = (project?.files || []).map(f => ({ id: f.id, path: f.path, size: Number(f.size) || 0, modified: Number(f.modified) || 0 }));
  lastWatchSignature = '';
  const directories = new Set(watchedFiles.map(file => path.dirname(path.resolve(file.path))));
  for (const [directory, watcher] of fileWatchers) {
    if (directories.has(directory)) continue;
    try { watcher.close(); } catch {}
    fileWatchers.delete(directory);
  }
  for (const directory of directories) {
    if (fileWatchers.has(directory)) continue;
    try {
      const watcher = fsSync.watch(directory, { persistent: false }, scheduleWatchedCheck);
      watcher.on('error', () => {
        try { watcher.close(); } catch {}
        if (fileWatchers.get(directory) === watcher) fileWatchers.delete(directory);
      });
      fileWatchers.set(directory, watcher);
    } catch {}
  }
}
async function checkWatchedFiles({ force = false } = {}) {
  if (watchChecking || busy || closeReady || exitRequested || !win || win.isDestroyed()) return;
  if (!force && !win.isVisible()) return;
  watchChecking = true;
  try {
    const snapshot = watchedFiles.slice();
    const missing = [], changed = [];
    await Promise.all(snapshot.map(async file => {
      const stat = await fs.stat(file.path).catch(() => null);
      if (!stat || !stat.isFile() || !await fs.access(file.path, fsSync.constants.R_OK).then(()=>true,()=>false)) { missing.push(file.id); return; }
      if (stat.size !== file.size || Math.abs(stat.mtimeMs - file.modified) > 1) {
        changed.push({ id: file.id, size: stat.size, modified: stat.mtimeMs });
      }
    }));
    missing.sort();
    changed.sort((a, b) => a.id.localeCompare(b.id));
    const sig = JSON.stringify({ missing, changed });
    if (force || sig !== lastWatchSignature) {
      lastWatchSignature = sig;
      safeSend(win, 'files-watch-changed', { missing, changed });
    }
  } finally {
    watchChecking = false;
  }
}
const BALL_SIZE = 72;
function clampBallPosition(x, y) {
  const area = screen.getDisplayMatching({ x: Math.round(x), y: Math.round(y), width: BALL_SIZE, height: BALL_SIZE }).workArea;
  return { x: Math.round(Math.max(area.x, Math.min(x, area.x + area.width - BALL_SIZE))), y: Math.round(Math.max(area.y, Math.min(y, area.y + area.height - BALL_SIZE))) };
}
function clampWorkspaceBounds(bounds) {
  const area = screen.getDisplayMatching(bounds).workArea;
  const width = Math.max(Math.min(520, area.width), Math.min(bounds.width, area.width));
  const height = Math.max(Math.min(620, area.height), Math.min(bounds.height, area.height));
  const x = Math.max(area.x, Math.min(bounds.x, area.x + area.width - width));
  const y = Math.max(area.y, Math.min(bounds.y, area.y + area.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}
function showBall() {
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.showInactive();
    ballWindow.setAlwaysOnTop(true, 'screen-saver');
  }
}
// Keep the transparent window alive until the renderer has finished folding.
// A stale completion must never hide a reopened panel or the workspace.
let panelSequence = 0, closingPanel = null;
function cancelPanelClose() {
  clearTimeout(closingPanel?.timer);
  closingPanel = null;
}
function updatePanelSide(open) {
  const ball = ballWindow.getBounds(), panel = win.getBounds();
  const x = ball.x + ball.width / 2 - panel.x;
  const y = ball.y + ball.height / 2 - panel.y;
  safeSend(ballWindow, 'panel-side', open ? (x < panel.width / 2 ? 'right' : 'left') : '');
  return { x, y };
}
function sendPanelMotion(open, drag = false) {
  const { x, y } = updatePanelSide(open);
  return safeSend(win, 'panel-motion', { open, drag, x, y, id: panelSequence });
}
function finishPanelClose(id) {
  if (!closingPanel || closingPanel.id !== id) return;
  if (closingPanel.mode===preferences.windowMode) hideToBall();
  else cancelPanelClose();
}
ipcMain.on('panel-folded', (event, id) => {
  if (win && !win.isDestroyed() && event.sender === win.webContents) finishPanelClose(id);
});
function background() {
  clearTimeout(collectionReturnTimer); floatingCollectionReturn = null;
  if (!win || win.isDestroyed() || !win.isVisible() || win.isMinimized() ||
      preferences.reduceMotion || !ballWindow || ballWindow.isDestroyed()) {
    hideToBall();
    return;
  }
  if (closingPanel) return;
  const id = ++panelSequence;
  // Fallback for a stalled or reloading renderer.
  if(preferences.windowMode==='workspace') showBall();
  closingPanel = { id, mode:preferences.windowMode, timer: setTimeout(() => finishPanelClose(id), 600) };
  if (!sendPanelMotion(false)) finishPanelClose(id);
}
function hideToBall() {
  cancelPanelClose();
  clearTimeout(collectionReturnTimer);floatingCollectionReturn=null;
  if (win && !win.isDestroyed()) {
    if (preferences.windowMode === 'workspace'){
      workspaceBounds = expandedWorkspaceRestore || win.getNormalBounds();
      safeSend(ballWindow,'workspace-folded',true);
    }
    win.hide(); win.setSkipTaskbar(true);
  }
  safeSend(ballWindow, 'panel-side', '');
  showBall();
}
function positionDropPanel() {
  if (!ballWindow || ballWindow.isDestroyed()) return;
  const ball = ballWindow.getBounds(), area = screen.getDisplayMatching(ball).workArea;
  const width = Math.min(({small:360,medium:400,large:440})[preferences.floatingSize] || 400, area.width), height = Math.min(width + 64, area.height);
  let x = ball.x - width - 12;
  if (x < area.x) x = ball.x + ball.width + 12;
  floatingBounds = { x: Math.max(area.x, Math.min(x, area.x + area.width - width)), y: Math.max(area.y, Math.min(ball.y - 70, area.y + area.height - height)), width, height };
}
async function activateBall() {
  if (closingPanel && preferences.windowMode==='floating') {
    cancelPanelClose();
    sendPanelMotion(true);
    win.focus();
    return;
  }
  if (win.isVisible() && preferences.windowMode === 'floating') { background(); return; }
  if (busy) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  await setWindowMode('floating');
}
let floatingCollectionReturn = null, collectionReturnTimer = null;
async function expandForCollection() {
  if (!preferences.ballDragExpand || busy || assignRequest || (!closingPanel && win.isVisible() && preferences.windowMode === 'floating')) return;
  floatingCollectionReturn = {mode:preferences.windowMode, visible:win.isVisible() && !closingPanel};
  await setWindowMode('floating', true);
}
handle('floating-activity', () => { clearTimeout(collectionReturnTimer); return true; });
handle('floating-collected', count => {
  if (!Number.isInteger(count) || count < 1 || count > 2000) return false;
  if (!floatingCollectionReturn || preferences.windowMode !== 'floating' || preferences.descriptionMode === 'each') return false;
  clearTimeout(collectionReturnTimer);
  collectionReturnTimer = setTimeout(async () => {
    const previous = floatingCollectionReturn;
    if (!previous || busy || preferences.windowMode !== 'floating') return;
    floatingCollectionReturn = null;
    try { if(previous.visible)await setWindowMode(previous.mode);else background(); }
    catch(error){logEvent('collection return: '+error.message);}
  }, 1400);
  return true;
});
function formatAccelerator(accelerator) {
  if (!accelerator) return '未设置';
  return accelerator.split('+').map(part => ({ CommandOrControl: 'Ctrl', Control: 'Ctrl', Command: 'Win', Super: 'Win', Alt: 'Alt', Shift: 'Shift' })[part] || part).join(' + ');
}
let registeredShortcutAccelerators = [];
function registerShortcuts(shortcuts = preferences.shortcuts) {
  if (process.env.FILE_ORBIT_TEST_DATA) return [];
  for (const accelerator of registeredShortcutAccelerators) { try { globalShortcut.unregister(accelerator); } catch {} }
  registeredShortcutAccelerators = [];
  const failed = [], used = new Set();
  const bindings = [
    ['capture', () => openPickerFromSelection().catch(() => {})],
    ['captureAlt', () => openPickerFromSelection().catch(() => {})],
    ['panel', () => showPanelFromShortcut()]
  ];
  for (const [action, handler] of bindings) {
    const accelerator = shortcuts?.[action];
    if (!accelerator || used.has(accelerator)) continue;
    used.add(accelerator);
    let registered = false;
    try { registered = globalShortcut.register(accelerator, handler); } catch { registered = false; }
    if (registered) registeredShortcutAccelerators.push(accelerator);
    else failed.push(accelerator);
  }
  return failed;
}
let lastPanelShortcut = 0;
// The OS repeats global hotkeys while a key is held; pressing again must not flicker the panel.
function showPanelFromShortcut() {
  const now = Date.now();
  if (now - lastPanelShortcut < 400) return;
  lastPanelShortcut = now;
  if (!win || win.isDestroyed()) return;
  if (!closingPanel && win.isVisible()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  activateBall().catch(error => logEvent(`shortcut activate failed: ${error.message}`));
}
const PICKER_SIZE = 420;
let pickerWindow, pickerPaths = [], pickerShownAt = 0, pickerDialogOpen = false, pickerCounts = { main: 0, data: 0, images: 0, references: 0, versions: 0 }, assignRequest = null;
function countFiles(project) {
  const counts = {main:0,...Object.fromEntries((project.categories||preferences.categories).map(c=>[c.id,0]))};
  for (const file of project?.files || []) if (Object.hasOwn(counts, file.relation)) counts[file.relation] += 1;
  return counts;
}
function pickerState() {
  const rows=activeCategories||preferences.categories;
  return {paths:pickerPaths.slice(),counts:{...pickerCounts},accent:preferences.accent,themeMode:preferences.themeMode,categories:rows,categoryLabels:C.labels(rows),categoryOrder:rows.map(c=>c.id)};
}
const relationLabelFor=id=>id==='main'?'主文件':(activeCategories||preferences.categories).find(c=>c.id===id)?.label;
function hidePicker() {
  pickerPaths = [];
  if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.hide();
}
function pickerBounds() {
  const cursor = screen.getCursorScreenPoint(), area = screen.getDisplayNearestPoint(cursor).workArea;
  return {
    x: Math.round(Math.max(area.x, Math.min(cursor.x - PICKER_SIZE / 2, area.x + area.width - PICKER_SIZE))),
    y: Math.round(Math.max(area.y, Math.min(cursor.y - PICKER_SIZE / 2, area.y + area.height - PICKER_SIZE))),
    width: PICKER_SIZE, height: PICKER_SIZE
  };
}
async function createPickerWindow() {
  pickerWindow = new BrowserWindow({ ...pickerBounds(), frame: false, thickFrame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, maximizable: false, minimizable: false, fullscreenable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false, focusable: true,
    title: 'File Orbit 放入位置', webPreferences: { preload: path.join(__dirname, 'picker-preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  // The wheel is a disc: keep the transparent corners click-through.
  applyDiscShape(pickerWindow, PICKER_SIZE);
  pickerWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  pickerWindow.webContents.on('will-navigate', event => event.preventDefault());
  pickerWindow.on('blur', () => {
    // Only auto-dismiss on blur when captured files are waiting for a click;
    // when empty, stay visible so the user can drag files from Desktop/Explorer onto the wheel.
    if (!assignRequest && !pickerDialogOpen && pickerPaths.length > 0 && Date.now() - pickerShownAt > 250) hidePicker();
  });
  pickerWindow.on('closed', () => { pickerWindow = null; });
  guardRenderer(pickerWindow, 'picker');
  await pickerWindow.loadFile(path.join(__dirname, 'picker.html'));
}
async function openPicker(paths = []) {
  pickerPaths = (Array.isArray(paths) ? paths : []).filter(item => typeof item === 'string' && path.isAbsolute(item)).slice(0, 2000);
  if (!pickerWindow || pickerWindow.isDestroyed()) await createPickerWindow();
  const bounds = pickerBounds();
  // setBounds keeps the size exact; setPosition drifts by ~2px per open at 125% scaling.
  pickerWindow.setBounds({ x: bounds.x, y: bounds.y, width: PICKER_SIZE, height: PICKER_SIZE });
  // Re-cut the disc for the display under the cursor (scale factors can differ per monitor).
  applyDiscShape(pickerWindow, PICKER_SIZE);
  pickerShownAt = Date.now();
  pickerWindow.show();
  pickerWindow.setAlwaysOnTop(true, 'screen-saver');
  pickerWindow.focus();
  safeSend(pickerWindow, 'picker-context', pickerState());
  return pickerState();
}
let pickerOpening = false;
async function openPickerFromSelection() {
  if (pickerOpening) return;
  pickerOpening = true;
  try {
    const wasVisible = !!(pickerWindow && !pickerWindow.isDestroyed() && pickerWindow.isVisible());
    let paths;
    if (process.platform === 'darwin') {
      const result = await dialog.showOpenDialog({ title: '选择要放入的文件', properties: ['openFile', 'multiSelections'] });
      if (result.canceled) return;
      paths = result.filePaths;
    } else {
      paths = await getSelectedPaths();
    }
    if (wasVisible && !paths.length && !pickerPaths.length) { hidePicker(); return; }
    await openPicker(paths);
  } finally { pickerOpening = false; }
}
async function raiseExistingWindow() {
  logEvent('second instance: raising the existing window');
  showBall();
  if (!win || win.isDestroyed()) return;
  if (closingPanel) return activateBall();
  if (win.isVisible()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  try { await setWindowMode('floating'); }
  catch (error) { logEvent(`raise window failed: ${error.message}`); win.show(); win.focus(); }
}
function assignFiles(paths, relation) {
  if (assignRequest) return Promise.reject(new Error('正在放入上一批文件，请稍候。'));
  if (!win || win.isDestroyed()) return Promise.reject(new Error('主窗口不可用，请重新启动 File Orbit。'));
  return new Promise((resolve, reject) => {
    const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const timer = setTimeout(() => {
      if (assignRequest?.requestId === requestId) assignRequest = null;
      reject(new Error('主窗口没有响应，请重试。'));
    }, 15000);
    assignRequest = {
      requestId,
      resolve: value => { clearTimeout(timer); resolve(value); },
      reject: error => { clearTimeout(timer); reject(error); }
    };
    win.webContents.send('assign-files', { requestId, paths: paths.slice(0, 2000), relation });
  });
}
let exitWatchdog = null;
function requestExit() {
  if (exitRequested || closeReady) return;
  if (busy) { dialog.showMessageBox(win, { type: 'info', message: '正在打包，请等待导出完成后再退出。' }).catch(() => {}); return; }
  exitRequested = true;
  logEvent('quit requested');
  if (!safeSend(win, 'prepare-close')) { forceQuit('no live window for the close handshake'); return; }
  clearTimeout(exitWatchdog);
  exitWatchdog = setTimeout(() => { if (!closeReady) forceQuit('renderer did not confirm close in 4s'); }, 4000);
}
function contextMenu() {
  return Menu.buildFromTemplate([
    { label: '展开拖放圆盘', click: () => { if (closingPanel || !win.isVisible() || preferences.windowMode !== 'floating') activateBall().catch(() => {}); else win.focus(); } },
    { label: '放入选中文件 (Ctrl+1)', click: () => { openPickerFromSelection().catch(() => {}); } },
    { label: '打开详细工作区', click: () => {
      if (busy && win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
      safeSend(win, 'open-workspace');
    } },
    { label: '收起为悬浮球', click: background },
    { type: 'separator' },
    { label: '退出 File Orbit', click: requestExit }
  ]);
}
// Windows window regions are in physical pixels, so a shape built in DIPs leaves the disc
// clipped and offset on scaled displays. Always scale by the target display's factor.
function discShape(size, scale = 1) {
  const pixels = Math.max(8, Math.round(size * scale)), radius = pixels / 2 - 2, shape = [];
  for (let y = 1; y < pixels - 1; y++) {
    const half = Math.sqrt(Math.max(0, radius ** 2 - (y + .5 - pixels / 2) ** 2));
    shape.push({ x: Math.floor(pixels / 2 - half), y, width: Math.max(1, Math.ceil(half * 2)), height: 1 });
  }
  return shape;
}
function applyDiscShape(window, size) {
  if (!['win32', 'linux'].includes(process.platform) || !window || window.isDestroyed()) return;
  const scale = screen.getDisplayMatching(window.getBounds()).scaleFactor || 1;
  window.setShape(discShape(size, scale));
}
async function createBallWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  const saved = preferences.ballPosition;
  const position = clampBallPosition(Number.isFinite(saved?.x) ? saved.x : area.x + area.width - 94, Number.isFinite(saved?.y) ? saved.y : area.y + Math.round(area.height * .4));
  ballWindow = new BrowserWindow({ ...position, width: BALL_SIZE, height: BALL_SIZE, frame: false, thickFrame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, maximizable: false, minimizable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, focusable: false, show: false,
    title: 'File Orbit 悬浮球', webPreferences: { preload: path.join(__dirname, 'ball-preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  // Match native hit testing to the circle, leaving the transparent corners usable.
  applyDiscShape(ballWindow, BALL_SIZE);
  ballWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ballWindow.webContents.on('will-navigate', event => event.preventDefault());
  ballWindow.on('close', event => { if (!closeReady) { event.preventDefault(); showBall(); } });
  guardRenderer(ballWindow, 'ball');
  await ballWindow.loadFile(path.join(__dirname, 'ball.html'));
  showBall();
}
function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png')).resize({ width: 20, height: 20 }));
  tray.setToolTip('File Orbit · 点击悬浮球展开拖放圆盘');
  tray.setContextMenu(contextMenu());
  tray.on('click', showBall);
  tray.on('double-click', () => activateBall().catch(() => {}));
}
let floatingDrag = null;
function startBallDrag(point) {
  dragOrigin = { pointer: point, osCursor: screen.getCursorScreenPoint(), bounds: ballWindow.getBounds() };
}
function moveBallDrag(point) {
  if (!dragOrigin || !ballWindow || ballWindow.isDestroyed()) return;
  const os = screen.getCursorScreenPoint();
  const useOs = os.x !== dragOrigin.osCursor.x || os.y !== dragOrigin.osCursor.y;
  const dx = useOs ? os.x - dragOrigin.osCursor.x : point.x - dragOrigin.pointer.x;
  const dy = useOs ? os.y - dragOrigin.osCursor.y : point.y - dragOrigin.pointer.y;
  const next = clampBallPosition(dragOrigin.bounds.x + dx, dragOrigin.bounds.y + dy);
  ballWindow.setBounds({ x: next.x, y: next.y, width: BALL_SIZE, height: BALL_SIZE });
}
async function endBallDrag() {
  const current = ballWindow.getBounds();
  const moved = dragOrigin && (current.x !== dragOrigin.bounds.x || current.y !== dragOrigin.bounds.y);
  dragOrigin = null;
  if (!moved) return;
  if (preferences.ballSnap) {
    const bounds = ballWindow.getBounds(), area = screen.getDisplayMatching(bounds).workArea;
    const left = area.x + 6, right = area.x + area.width - BALL_SIZE - 6;
    const x = Math.abs(bounds.x-left) < Math.abs(bounds.x-right) ? left : right;
    ballWindow.setBounds({x,y:bounds.y,width:BALL_SIZE,height:BALL_SIZE});
  }
  const { x, y } = ballWindow.getBounds(); preferences.ballPosition = { x, y };
  applyDiscShape(ballWindow, BALL_SIZE);
  if (win.isVisible() && preferences.windowMode === 'floating' && !closingPanel) {
    positionDropPanel();
    win.setBounds(floatingBounds);
    updatePanelSide(true);
  }
  await savePreferences();
}
ipcMain.on('ball-drag-start', (event, point) => {
  if (!ballWindow || event.sender !== ballWindow.webContents) return;
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
  startBallDrag(point);
});
ipcMain.on('ball-drag-move', (event, point) => {
  if (!ballWindow || event.sender !== ballWindow.webContents) return;
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
  moveBallDrag(point);
});
ipcMain.on('floating-drag-start', (event, point) => {
  if (!win || event.sender !== win.webContents || preferences.windowMode !== 'floating') return;
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
  floatingDrag = { pointer: point, osCursor: screen.getCursorScreenPoint(), bounds: win.getBounds() };
});
ipcMain.on('floating-drag-move', (event, point) => {
  if (!floatingDrag || !win || event.sender !== win.webContents || preferences.windowMode !== 'floating') return;
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
  const os = screen.getCursorScreenPoint();
  const useOs = os.x !== floatingDrag.osCursor.x || os.y !== floatingDrag.osCursor.y;
  const dx = useOs ? os.x - floatingDrag.osCursor.x : point.x - floatingDrag.pointer.x;
  const dy = useOs ? os.y - floatingDrag.osCursor.y : point.y - floatingDrag.pointer.y;
  const target = { x: Math.round(floatingDrag.bounds.x + dx), y: Math.round(floatingDrag.bounds.y + dy), width: floatingDrag.bounds.width, height: floatingDrag.bounds.height };
  const area = screen.getDisplayMatching(target).workArea;
  target.x = Math.max(area.x - Math.round(target.width * 0.4), Math.min(target.x, area.x + area.width - Math.round(target.width * 0.6)));
  target.y = Math.max(area.y, Math.min(target.y, area.y + area.height - Math.round(target.height * 0.5)));
  win.setBounds(target);
  floatingBounds = target;
});
ipcMain.on('floating-drag-end', event => {
  if (!win || event.sender !== win.webContents) return;
  if (floatingDrag && preferences.windowMode === 'floating') floatingBounds = win.getBounds();
  floatingDrag = null;
});
ipcMain.handle('ball-action', async (event, action, point) => {
  if (!ballWindow || event.sender !== ballWindow.webContents) return { ok: false, error: '无效的悬浮球请求。' };
  try {
    if (action === 'ready') return { ok: true, value: ballAppearance() };
    if (action === 'drag-hover') { await expandForCollection(); return {ok:true}; }
    if (action === 'drop') { await openPicker(point); return {ok:true}; }
    if(action==='workspace'){safeSend(win,'open-workspace');return {ok:true};}
    if (action === 'activate') { await activateBall(); return { ok: true }; }
    if (action === 'menu') { contextMenu().popup({ window: ballWindow }); return { ok: true }; }
    if (action === 'drag-end') { await endBallDrag(); return { ok: true }; }
    if (!['drag-start', 'drag-move'].includes(action) || !Number.isFinite(point?.x) || !Number.isFinite(point?.y) || Math.abs(point.x) > 100000 || Math.abs(point.y) > 100000) throw new Error('无效的移动位置。');
    if (action === 'drag-start') { startBallDrag(point); return { ok: true }; }
    moveBallDrag(point);
    return { ok: true };
  } catch (error) { return { ok: false, error: error.message }; }
});
ipcMain.handle('picker-action', async (event, action, payload) => {
  if (!pickerWindow || event.sender !== pickerWindow.webContents) return { ok: false, error: '无效的放入请求。' };
  try {
    if (action === 'ready') return { ok: true, value: pickerState() };
    if (action === 'cancel') { hidePicker(); return { ok: true }; }
    if (action === 'pick') {
      const relation = payload?.relation;
      if (relation!=='main' && !C.validId(relation)) throw new Error('请选择放入的位置。');
      pickerDialogOpen = true;
      try {
        const result = await dialog.showOpenDialog(pickerWindow, { title: relation === 'main' ? '选择主文件' : `添加${relationLabelFor(relation)||'附件'}`, properties: relation === 'main' ? ['openFile'] : ['openFile', 'multiSelections'] });
        return { ok: true, value: result.canceled ? [] : result.filePaths };
      } finally { pickerDialogOpen = false; }
    }
    if (action !== 'assign') throw new Error('不支持的操作。');
    const relation = payload?.relation;
    if (relation!=='main' && !C.validId(relation)) throw new Error('请选择放入的位置。');
    const paths = (Array.isArray(payload?.paths) && payload.paths.length ? payload.paths : pickerPaths)
      .filter(item => typeof item === 'string' && path.isAbsolute(item)).slice(0, 2000);
    if (!paths.length) throw new Error('没有可放入的文件。');
    const value = await assignFiles(paths, relation);
    if (value?.counts) pickerCounts = value.counts;
    pickerPaths = [];
    return { ok: true, value };
  } catch (error) { return { ok: false, error: error.message || '放入失败，请重试。' }; }
});
ipcMain.handle('assign-done', (event, payload) => {
  if (!win || event.sender !== win.webContents) return { ok: false, error: '无效的请求来源。' };
  if (!assignRequest || payload?.requestId !== assignRequest.requestId) return { ok: false, error: '请求已过期。' };
  const request = assignRequest;
  assignRequest = null;
  if (payload.ok) request.resolve(payload.value); else request.reject(new Error(payload.error || '放入失败，请重试。'));
  return { ok: true };
});
async function setWindowMode(mode, dragOpen = false) {
  if(mode==='workspace'){floatingCollectionReturn=null;clearTimeout(collectionReturnTimer);}
  if (!['floating', 'workspace'].includes(mode)) throw new Error('无效的窗口模式。');
  if (busy) throw new Error('请等待当前导出完成后再切换窗口。');
  const wasPanel=preferences.windowMode==='floating';
  const revealPanel = mode === 'floating' && (closingPanel || !win.isVisible() || preferences.windowMode !== mode);
  cancelPanelClose();
  if (mode !== preferences.windowMode) {
    if (preferences.windowMode === 'floating') floatingBounds = win.getNormalBounds();
    else { workspaceBounds = expandedWorkspaceRestore || win.getNormalBounds(); expandedWorkspaceRestore = null; }
    preferences.windowMode = mode;
  }
  if (win.isMaximized()) win.unmaximize();
  const floating = mode === 'floating';
  win.setMinimumSize(floating ? 320 : 520, floating ? 400 : 620);
  win.setResizable(!floating);
  win.setAlwaysOnTop(floating && preferences.floatingOnTop !== false, 'screen-saver');
  win.setMaximizable(false);
  if (floating) positionDropPanel();
  else if (!expandedWorkspaceRestore && workspaceBounds) workspaceBounds = clampWorkspaceBounds(workspaceBounds);
  win.setBounds(floating ? floatingBounds : expandedWorkspaceRestore ? screen.getDisplayMatching(win.getBounds()).workArea : workspaceBounds);
  win.setSkipTaskbar(floating);
  if (floating) showBall(); else ballWindow?.hide();
  if (win.isMinimized()) win.restore();
  safeSend(win, 'preferences-changed', { ...preferences });
  if (revealPanel) sendPanelMotion(true, dragOpen);
  if(!floating && (!win.isVisible()||wasPanel) && !preferences.reduceMotion)sendPanelMotion(true);
  if (!floating) safeSend(ballWindow, 'panel-side', '');
  win.show(); win.setAlwaysOnTop(floating && preferences.floatingOnTop !== false, 'screen-saver'); win.focus();
  safeSend(win, 'maximized-changed', !!expandedWorkspaceRestore && !floating);
  await savePreferences();
  return { ...preferences };
}
async function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  floatingBounds = { x: area.x + Math.max(0, area.width - 488), y: area.y + Math.min(70, Math.max(0, area.height - 600)), width: 460, height: 590 };
  workspaceBounds = { x: area.x + Math.max(0, Math.floor((area.width - 1280) / 2)), y: area.y + Math.max(0, Math.floor((area.height - 860) / 2)), width: Math.min(1280, area.width), height: Math.min(860, area.height) };
  const floating = preferences.windowMode === 'floating';
  win = new BrowserWindow({ ...(floating ? floatingBounds : workspaceBounds), minWidth: floating ? 320 : 520, minHeight: floating ? 400 : 620, frame: false, transparent: true, thickFrame: false, hasShadow: false,
    alwaysOnTop: floating, maximizable: false, show: false, skipTaskbar: true,
    title: 'File Orbit', backgroundColor: '#00000000',
    icon: nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png')),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false }
  });
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
    app.on('activate', () => { if (win && !win.isDestroyed()) setWindowMode('workspace').catch(() => {}); });
  } else Menu.setApplicationMenu(null);
  win.on('show',()=>safeSend(win,'window-visibility',true));
  win.on('hide',()=>safeSend(win,'window-visibility',false));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => callback(false));
  win.on('close', event => {
    if (closeReady) return;
    event.preventDefault();
    if(preferences.windowMode==='floating')hideToBall();else closeWorkspace();
  });
  win.on('move', () => {
    if (!expandedWorkspaceRestore || preferences.windowMode !== 'workspace') return;
    const b = win.getBounds(), area = screen.getDisplayMatching(b).workArea;
    if (Math.abs(b.x - area.x) > 4 || Math.abs(b.y - area.y) > 4) {
      expandedWorkspaceRestore = null;
      safeSend(win, 'maximized-changed', false);
    }
  });
  win.on('focus', () => { checkWatchedFiles().catch(() => {}); });
  win.on('unresponsive', () => logEvent('main window unresponsive'));
  guardRenderer(win, 'main');
  await createBallWindow();
  await win.loadFile(path.join(__dirname, 'index.html'));
  createTray();
  clearInterval(watchTimer);
  watchTimer = setInterval(() => { checkWatchedFiles().catch(() => {}); }, 2500);
  watchTimer.unref?.();
}
function closeWorkspace(){
  if(preferences.windowMode==='workspace'){
    if(preferences.closeAction==='quit')return requestExit();
    if(preferences.closeAction==='minimize')return win.minimize();
  }
  background();
}
handle('close-window',closeWorkspace);
handle('window-minimize',()=>{if(preferences.windowMode==='workspace'){win.setSkipTaskbar(false);win.minimize();}});
handle('background', background);
handle('request-exit', requestExit);
handle('bootstrap', async () => {
  let project = empty(), warning = '';
  try { project = validateProject(JSON.parse(await fs.readFile(path.join(app.getPath('userData'), 'draft.json'), 'utf8'))); }
  catch (error) { if (error.code !== 'ENOENT') warning = '上次的草稿无法读取。你仍可以打开之前保存的 .orbit 项目。'; }
  pickerCounts = countFiles(project);
  setWatchedProject(project);
  return { project, warning, relations: RELATIONS, guideVersion: GUIDE_VERSION, preferences: { ...preferences } };
});
handle('open-picker', paths => openPicker(paths));
handle('set-window-mode', setWindowMode);
const preferenceOptions = {closeAction:['ball','minimize','quit'],afterExport:['select','folder','none'],layout:['orbit','list'],descriptionMode:['later','each'],accent:['violet','blue','green','graphite','rose','amber','teal','indigo'],themeMode:['system','light','dark'],density:['standard','compact'],floatingSize:['small','medium','large'],startupMode:['ball','floating','workspace'],compressionMode:['smart','max','store']};
handle('set-preferences', async changes => {
  if (!changes || typeof changes !== 'object') throw new Error('设置无效');
  const updated = {...preferences, categoryLabels: {...preferences.categoryLabels}, categoryOrder: [...preferences.categoryOrder], shortcuts: {...preferences.shortcuts}};
  for (const [key,value] of Object.entries(changes)) {
    if (preferenceOptions[key]?.includes(value)) updated[key]=value;
    else if(key==='onboardingVersion' && Number.isFinite(value) && value>=0) updated[key]=value;
    else if (booleanPreferences.includes(key) && typeof value==='boolean') updated[key]=value;
    else if(key==='ballOpacity' && Number.isFinite(value) && value>=.6 && value<=1) updated[key]=value;
    else if(key==='categories'||key==='personalCategories') {
      updated[key]=C.parse(value);
      if(key==='categories'){ updated.categoryLabels=C.labels(updated.categories); updated.categoryOrder=updated.categories.map(c=>c.id); }
    }
    else if(key==='categoryLabels') {
      if(!value || typeof value!=='object' || Array.isArray(value)) throw new Error('分类名称无效');
      for(const [category,label] of Object.entries(value)) {
        if(!DEFAULT_CATEGORY_ORDER.includes(category) || typeof label!=='string' || !label.trim() || label.trim().length>12) throw new Error('分类名称需为1—12个字符');
        updated.categoryLabels[category]=label.trim();
      }
    }
    else if(key==='categoryOrder') {
      if(!Array.isArray(value) || value.length!==4 || new Set(value).size!==4 || !value.every(category=>DEFAULT_CATEGORY_ORDER.includes(category))) throw new Error('圆盘四个位置需分别选择不同分类');
      updated.categoryOrder=[...value];
    }
    else if(key==='shortcuts') {
      if(!value || typeof value!=='object' || Array.isArray(value)) throw new Error('快捷键设置无效');
      for(const [action,accelerator] of Object.entries(value)) {
        if(!SHORTCUT_KEYS.includes(action)) throw new Error('不支持的快捷键项目');
        if(!isValidAccelerator(accelerator)) throw new Error('快捷键需要包含 Ctrl、Alt 或 Shift 加一个按键');
        updated.shortcuts[action]=accelerator;
      }
    }
    else throw new Error('设置值无效');
  }
  const shortcutChanged = JSON.stringify(updated.shortcuts) !== JSON.stringify(preferences.shortcuts);
  if (shortcutChanged) {
    const failed = registerShortcuts(updated.shortcuts);
    if (failed.length) {
      registerShortcuts(preferences.shortcuts);
      throw new Error(`快捷键 ${failed.map(formatAccelerator).join('、')} 已被其他程序占用，请换一个组合。`);
    }
  }
  Object.assign(preferences,updated);
  await savePreferences();
  ballWindow?.setOpacity(preferences.ballOpacity);
  safeSend(ballWindow, 'accent-changed', ballAppearance());
  if (pickerWindow && !pickerWindow.isDestroyed()) safeSend(pickerWindow, 'picker-context', pickerState());
  if(preferences.windowMode==='floating') { positionDropPanel(); win.setBounds(floatingBounds); win.setAlwaysOnTop(preferences.floatingOnTop!==false,'screen-saver'); }
  safeSend(win,'preferences-changed',{...preferences});
  return {...preferences};
});
let expandedWorkspaceRestore = null;
// Transparent Windows surfaces cannot use the native maximize animation reliably, so fill the work area manually.
function maximizeWorkspace() {
  if (!win || win.isDestroyed() || preferences.windowMode !== 'workspace' || expandedWorkspaceRestore) return;
  expandedWorkspaceRestore = win.getBounds();
  win.setBounds(screen.getDisplayMatching(expandedWorkspaceRestore).workArea);
  safeSend(win, 'maximized-changed', true);
}
handle('window-maximize',()=>{
  if(preferences.windowMode!=='workspace')return { maximized: false };
  if(expandedWorkspaceRestore) {
    win.setBounds(expandedWorkspaceRestore);expandedWorkspaceRestore=null;
  } else {
    maximizeWorkspace();
  }
  const maximized = !!expandedWorkspaceRestore;
  safeSend(win, 'maximized-changed', maximized);
  return { maximized };
});
handle('window-resize', bounds => {
  if (preferences.windowMode !== 'workspace' || !bounds || typeof bounds !== 'object') return;
  const current = win.getBounds();
  const x = Number.isFinite(bounds.x) ? Math.round(bounds.x) : current.x;
  const y = Number.isFinite(bounds.y) ? Math.round(bounds.y) : current.y;
  const width = Math.max(520, Number.isFinite(bounds.width) ? Math.round(bounds.width) : current.width);
  const height = Math.max(620, Number.isFinite(bounds.height) ? Math.round(bounds.height) : current.height);
  if (expandedWorkspaceRestore) { expandedWorkspaceRestore = null; safeSend(win, 'maximized-changed', false); }
  win.setBounds({ x, y, width, height });
});
handle('window-bounds', () => win.getBounds());

handle('set-layout', async layout => {
  if (!['orbit', 'list'].includes(layout)) throw new Error('无效的工作区视图。');
  preferences.layout = layout; await savePreferences(); return { ...preferences };
});
handle('set-description-mode', async mode => {
  if (!['later', 'each'].includes(mode)) throw new Error('无效的说明填写方式。');
  preferences.descriptionMode = mode;
  await savePreferences();
  return { ...preferences };
});
handle('pick-files', async relation => {
  if (relation!=='main' && !C.validId(relation)) throw new Error('请选择有效的文件关系。');
  const relationLabel = relation === 'main' ? RELATIONS.main.label : (relationLabelFor(relation)||'附件');
  const result = await dialog.showOpenDialog(win, { title: relation === 'main' ? '选择主文件' : `添加${relationLabel}`, properties: relation === 'main' ? ['openFile'] : ['openFile', 'multiSelections'] });
  return result.canceled ? null : inspectPaths(result.filePaths, relation);
});
handle('pick-folder', async relation => {
  if (relation!=='main' && !C.validId(relation) || relation === 'main') throw new Error('请选择有效的关联关系。');
  const result = await dialog.showOpenDialog(win, { title: `添加文件夹到${relationLabelFor(relation)||'附件'}`, properties: ['openDirectory'] });
  return result.canceled ? null : inspectPaths(result.filePaths, relation);
});
handle('relink-file', async () => {
  const result = await dialog.showOpenDialog(win, { title: '重新定位原文件', properties: ['openFile'] });
  return result.canceled ? null : inspectRelink(result.filePaths[0]);
});
handle('inspect-files', inspectPaths);
handle('pick-smart', async hasMain => {
  const result = await dialog.showOpenDialog(win, { title: '智能分类导入（可一次多选）', properties: ['openFile', 'multiSelections'] });
  return result.canceled ? null : inspectSmartPaths(result.filePaths, !!hasMain);
});
handle('inspect-smart', (paths, hasMain) => inspectSmartPaths(paths, !!hasMain));
const EXECUTABLE_EXTS = new Set(['.exe', '.bat', '.cmd', '.com', '.scr', '.msi', '.vbs', '.vbe', '.wsf', '.wsh', '.hta', '.pif', '.reg', '.ps1']);
handle('open-file', async filePath => {
  if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) throw new Error('文件路径无效。');
  const resolved = path.resolve(filePath);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat || !stat.isFile()) throw new Error('找不到该原文件，可能已移动或删除。');
  if (EXECUTABLE_EXTS.has(path.extname(resolved).toLowerCase())) {
    const choice = await dialog.showMessageBox(win, { type: 'warning', buttons: ['在文件夹中显示', '取消'], defaultId: 0, cancelId: 1, title: '安全提示', message: '该文件为可执行程序或脚本，为保障安全不会直接运行', detail: path.basename(resolved) });
    if (choice.response === 0) shell.showItemInFolder(resolved);
    return;
  }
  const error = await shell.openPath(resolved);
  if (error) throw new Error('无法打开原文件，请检查系统默认打开方式。');
});
handle('file-preview', require('./file-preview.cjs').previewFile);
handle('copy-text', async text => {
  const value=String(text??'');
  try {
    await clipboard.writeText(value);
    const readback=await clipboard.readText();
    return readback.replaceAll('\r\n','\n')===value.replaceAll('\r\n','\n');
  }catch{return false;}
});
handle('save-draft', raw => {
  const project = validateProject(raw);
  pickerCounts = countFiles(project);
  setWatchedProject(project);
  draftQueue = draftQueue.catch(() => {}).then(() => atomicJson(path.join(app.getPath('userData'), 'draft.json'), project));
  return draftQueue;
});
handle('close-ready', async raw => {
  if (busy) throw new Error('正在打包，请等待导出完成后再关闭。');
  try {
    const project = validateProject(raw);
    pickerCounts = countFiles(project);
    draftQueue = draftQueue.catch(() => {}).then(() => atomicJson(path.join(app.getPath('userData'), 'draft.json'), project));
    await draftQueue; await settingsQueue; await shares.closeAll(); closeReady = true;
    clearTimeout(exitWatchdog);
  } catch (error) { clearTimeout(exitWatchdog); exitRequested = false; if (win && !win.isDestroyed()) { win.show(); win.focus(); } throw error; }
});
handle('finish-close', () => { if (closeReady) setImmediate(() => app.quit()); });
handle('save-project', async raw => {
  const project = validateProject(raw);
  const result = await dialog.showSaveDialog(win, { title: '保存可继续编辑的项目', defaultPath: `${cleanName(project.title)}.orbit`, filters: [{ name: 'File Orbit 项目', extensions: ['orbit'] }] });
  if (result.canceled) return null;
  if (project.files.some(f => path.resolve(f.path).toLowerCase() === path.resolve(result.filePath).toLowerCase())) throw new Error('项目文件不能覆盖原始材料，请选择其他文件名。');
  await atomicJson(result.filePath, project);
  await recordRecentProject(result.filePath, project.title);
  return result.filePath;
});
async function loadOrbitOrBundle(selectedPath) {
  const resolved = path.resolve(selectedPath);
  const ext = path.extname(resolved).toLowerCase();
  if (ext === '.zip') {
    await peekBundleManifest(resolved);
    const dirChoice = await dialog.showOpenDialog(win, { title: '选择交付包解压与恢复的位置', buttonLabel: '解压并打开', defaultPath: path.dirname(resolved), properties: ['openDirectory', 'createDirectory'] });
    if (dirChoice.canceled || !dirChoice.filePaths?.[0]) return null;
    const imported = await importBundleZip(resolved, dirChoice.filePaths[0]);
    pickerCounts = countFiles(imported.project);
    setWatchedProject(imported.project);
    const projectPath = path.join(imported.extractDir, `${cleanName(imported.project.title)}.orbit`);
    await atomicJson(projectPath, imported.project);
    await recordRecentProject(projectPath, imported.project.title);
    return { project: imported.project, check: await preflight(imported.project), importedFromZip: true, extractDir: imported.extractDir, filePath: projectPath };
  }
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat || !stat.isFile()) throw new Error('找不到该项目文件，可能已移动或删除。');
  if (stat.size > 12 * 1024 * 1024) throw new Error('项目文件过大，无法打开。');
  const project = validateProject(JSON.parse(await fs.readFile(resolved, 'utf8')));
  pickerCounts = countFiles(project);
  setWatchedProject(project);
  await recordRecentProject(resolved, project.title);
  return { project, check: await preflight(project), filePath: resolved };
}
handle('open-project', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '打开项目或导入已导出的交付包',
    properties: ['openFile'],
    filters: [
      { name: 'File Orbit 项目或交付包 (*.orbit, *.zip)', extensions: ['orbit', 'zip'] },
      { name: 'File Orbit 项目 (*.orbit)', extensions: ['orbit'] },
      { name: 'File Orbit 交付包 (*.zip)', extensions: ['zip'] }
    ]
  });
  if (result.canceled || !result.filePaths?.[0]) return null;
  return loadOrbitOrBundle(result.filePaths[0]);
});
handle('import-bundle', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '导入已导出的 ZIP 交付包（二次修订）',
    properties: ['openFile'],
    filters: [{ name: 'File Orbit 交付包 (*.zip)', extensions: ['zip'] }]
  });
  if (result.canceled || !result.filePaths?.[0]) return null;
  return loadOrbitOrBundle(result.filePaths[0]);
});
handle('open-recent-project', async filePath => {
  if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) throw new Error('项目路径无效。');
  const resolved = path.resolve(filePath);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat || !stat.isFile()) {
    await removeRecentProject(resolved);
    throw new Error('找不到该项目文件，已从最近记录移除。');
  }
  return loadOrbitOrBundle(resolved);
});
handle('clear-recent-projects', async () => {
  preferences.recentProjects = [];
  await savePreferences();
  safeSend(win, 'preferences-changed', { ...preferences });
  return { ...preferences };
});
handle('sync-file-stat', async filePath => inspectRelink(filePath));
handle('preflight', preflight);
handle('preview', raw => {
  const source = validateProject(raw);
  const project = deliveryProject(source);
  return makeReadme({ ...project, isPreview: true, accent: preferences.accent, categoryLabels: preferences.categoryLabels, omittedHistory: source.files.length - project.files.length, createdAt: new Date().toISOString(), files: assignArchivePaths(project.files,project.categories) });
});
handle('export-directory',async reset=>{
  let directory='';
  if(!reset){
    const choice=await dialog.showOpenDialog(win,{title:'选择默认导出目录',properties:['openDirectory','createDirectory']});
    if(choice.canceled)return preferences;
    directory=choice.filePaths[0];
  }
  preferences.exportDirectory=directory;preferences.lastExportDirectory='';
  await savePreferences();return preferences;
});
handle('open-export',async filename=>{
  if(!exportedPaths.has(filename)||path.extname(filename).toLowerCase()!=='.zip')throw Error('请先导出 ZIP 文件包');
  const error=await shell.openPath(filename);
  if(error)throw Error(error);
});
handle('compare-files',async files=>{
  if(!Array.isArray(files)||files.length>4000)throw Error('文件数量超出限制');
  const hashes=[];
  for(const file of files){
    try{
      if(typeof file!=='string'||!path.isAbsolute(file)||!(await fs.stat(file)).isFile()) throw Error();
      const hash=require('node:crypto').createHash('sha256');
      for await(const chunk of fsSync.createReadStream(file))hash.update(chunk);
      hashes.push(hash.digest('hex'));
    }catch{hashes.push(null);}
  }
  return hashes;
});
async function exportRoot(){
  for(const folder of [preferences.rememberExport&&preferences.lastExportDirectory,preferences.exportDirectory]){
    if(folder&&(await fs.stat(folder).catch(()=>null))?.isDirectory())return folder;
  }
  return app.getPath('documents');
}
function numberedPath(file) {
  if(!preferences.numberExports)return file;
  const {dir,name,ext}=path.parse(file);
  let candidate=file,number=1;
  while(fsSync.existsSync(candidate))candidate=path.join(dir,`${name} (${++number})${ext}`);
  return candidate;
}
handle('export', async raw => {
  if (busy) throw new Error('正在打包，请等待当前导出完成。');
  busy = true;
  activeExportAbort = new AbortController();
  try {
    const project = validateProject(raw);
    if (!project.files.some(f => f.relation === 'main')) throw new Error('请先设置主文件。');
    const check = await preflight(deliveryProject(project));
    if (activeExportAbort.signal.aborted) return { canceled: true };
    if (check.missing.length) throw new Error(`找不到以下原文件：${check.missing.map(f => f.name).join('、')}。请重新定位或移除后再导出。`);
    if (check.changed.length) {
      const result = await dialog.showMessageBox(win, { type: 'question', buttons: ['打包当前版本', '取消'], defaultId: 0, cancelId: 1, title: '原文件已更新', message: '以下文件在添加后发生了变化', detail: `${check.changed.join('\n')}\n\n继续将打包磁盘上的当前版本。` });
      if (result.response !== 0) return null;
      if (activeExportAbort.signal.aborted) return { canceled: true };
    }
    const result = await dialog.showSaveDialog(win, { title: '导出带说明的文件包', defaultPath: numberedPath(path.join(await exportRoot(), cleanName(project.title)+'.zip')), filters: [{ name: 'ZIP 文件包', extensions: ['zip'] }] });
    if (result.canceled) return null;
    try {
      const filename=numberedPath(/\.zip$/i.test(result.filePath)?result.filePath:result.filePath+'.zip');
      const exported = await exportBundle({ ...project, accent: preferences.accent, categoryLabels: preferences.categoryLabels, compression: preferences.compressionMode }, filename, progress => safeSend(win, 'export-progress', progress), { signal: activeExportAbort.signal, compression: preferences.compressionMode, noOverwrite: preferences.numberExports||!/\.zip$/i.test(result.filePath) });
      exportedPaths.add(exported.path);
      if(preferences.rememberExport){
        preferences.lastExportDirectory=path.dirname(exported.path);
        await savePreferences().catch(e=>logEvent(e.message));
      }
      if(preferences.afterExport==='select'){try{shell.showItemInFolder(exported.path);}catch(e){logEvent(e.message);}}
      if(preferences.afterExport==='folder')shell.openPath(path.dirname(exported.path)).catch(e=>logEvent(e.message));
      return exported;
    } catch (error) {
      if (error?.code === 'EXPORT_CANCELED') return { canceled: true };
      throw error;
    }
  } finally { activeExportAbort = null; busy = false; }
});
handle('create-share', async raw => {
  if (busy) throw new Error('正在处理文件，请等待当前任务完成。');
  busy = true;
  try {
    const project = validateProject(raw);
    return await shares.create(project, { accent: preferences.accent, categoryLabels: preferences.categoryLabels, compression: preferences.compressionMode });
  } finally { busy = false; }
});
handle('open-share', async id => {
  const share = shares.get(id);
  if (!share) throw new Error('链接已失效，请重新生成。');
  await shell.openExternal(share.url, { activate: true });
  return true;
});
handle('stop-share', async id => {
  if (!shares.get(id)) throw new Error('链接已经停止或不存在。');
  await shares.stop(id);
  return true;
});
handle('cancel-export', () => {
  if (!activeExportAbort) return false;
  activeExportAbort.abort();
  return true;
});
handle('reveal-export', filename => {
  if (!exportedPaths.has(filename)) throw new Error('请先导出文件包。');
  shell.showItemInFolder(filename);
});
handle('reveal-file', async filename => {
  if (typeof filename !== 'string' || !path.isAbsolute(filename)) throw new Error('文件路径无效');
  await fs.access(filename);
  shell.showItemInFolder(filename);
});
handle('reveal-data', async () => {
  const error = await shell.openPath(app.getPath('userData'));
  if (error) throw new Error('无法打开草稿文件夹。');
});
handle('compact', background);
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) {
  // Another instance already owns the app: leave immediately instead of half-starting.
  app.exit(0);
} else {
  app.on('second-instance', (_event, argv) => { (argv.includes('--workspace') ? setWindowMode('workspace') : raiseExistingWindow()).catch(() => {}); });
  app.whenReady().then(async () => {
    logEvent(`app ready ${app.getVersion?.() || ''}`.trim());
    await fs.mkdir(app.getPath('userData'), { recursive: true });
    try {
      const saved = JSON.parse(await fs.readFile(path.join(app.getPath('userData'), 'preferences.json'), 'utf8'));
      for(const [key,options] of Object.entries(preferenceOptions)) if(options.includes(saved[key]))preferences[key]=saved[key];
      for(const key of booleanPreferences)if(typeof saved[key]==='boolean')preferences[key]=saved[key];
      if(Number.isFinite(saved.onboardingVersion))preferences.onboardingVersion=saved.onboardingVersion;
      if(Number.isFinite(saved.ballOpacity)&&saved.ballOpacity>=.6&&saved.ballOpacity<=1)preferences.ballOpacity=saved.ballOpacity;
      preferences.categoryLabels=normalizeCategoryLabels(saved.categoryLabels);
      preferences.categoryOrder=normalizeCategoryOrder(saved.categoryOrder);
      preferences.categories=C.legacy(saved.categoryLabels,saved.categoryOrder);
      for(const key of ['categories','personalCategories']) {
        try {if(saved[key]?.length)preferences[key]=C.parse(saved[key]);} catch {}
      }
      for(const key of ['lastExportDirectory','exportDirectory'])if(typeof saved[key]==='string'&&path.isAbsolute(saved[key]))preferences[key]=saved[key];
      if (saved.shortcuts && typeof saved.shortcuts === 'object') preferences.shortcuts = normalizeShortcuts(saved.shortcuts);
      if (['later', 'each'].includes(saved.descriptionMode)) preferences.descriptionMode = saved.descriptionMode;
      if (Number.isFinite(saved.ballPosition?.x) && Number.isFinite(saved.ballPosition?.y)) preferences.ballPosition = saved.ballPosition;
      if (Array.isArray(saved.recentProjects)) {
        preferences.recentProjects = saved.recentProjects
          .filter(item => item && typeof item.path === 'string' && path.isAbsolute(item.path))
          .slice(0, 8)
          .map(item => ({ path: path.resolve(item.path), title: String(item.title || path.basename(item.path, path.extname(item.path))).slice(0, 120), updatedAt: String(item.updatedAt || '') }));
      }
    } catch {}
    try {
      await createWindow();
      // 首次启动直接进入工作区并铺满屏幕，随后由渲染进程弹出完整的新手引导。
      const firstRun = preferences.onboardingVersion !== GUIDE_VERSION;
      const startupMode = process.env.FILE_ORBIT_TEST_STARTUP || (process.argv.includes('--workspace') ? 'workspace' : firstRun ? 'workspace' : preferences.startupMode);
      // 'ball' is the default state right after createWindow; only floating/workspace need an explicit switch.
      if (startupMode !== 'ball') await setWindowMode(startupMode);
      if (firstRun && startupMode === 'workspace' && !process.env.FILE_ORBIT_TEST_STARTUP) maximizeWorkspace();
      ballWindow.setOpacity(preferences.ballOpacity);
      safeSend(ballWindow, 'accent-changed', ballAppearance());
    } catch (error) {
      logEvent(`startup failed: ${error.message}`);
      // Never leave a headless zombie that blocks every later launch.
      forceQuit('startup failed');
      return;
    }
    if (!process.env.FILE_ORBIT_TEST_DATA) {
      // Launch the persistent Ctrl+1 STA daemon in background so every hotkey press responds in ~15-90ms.
      setTimeout(() => { startSelectionDaemon().catch(() => {}); }, 500);
      const failed = registerShortcuts();
      if (failed.length) logEvent(`shortcuts unavailable: ${failed.map(formatAccelerator).join(', ')}`);
    }
  });
}
app.on('before-quit', event => {
  if (closeReady) { logEvent('quitting'); return; }
  event.preventDefault();
  requestExit();
});
app.on('window-all-closed', () => { if (closeReady) app.quit(); });
app.on('child-process-gone', (_event, details) => { logEvent(`child process gone: ${details.type} ${details.reason} exit=${details.exitCode}`); });
app.on('will-quit', () => { clearInterval(watchTimer); stopSelectionDaemon(); globalShortcut.unregisterAll(); tray?.destroy(); });
