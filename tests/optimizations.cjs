const { getMain } = require('./helpers.cjs');
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

async function run() {
  const root = path.resolve(__dirname, '..');
  const work = path.join(root, 'work');
  await fs.mkdir(work, { recursive: true });
  const runDir = await fs.mkdtemp(path.join(work, 'optimizations-'));
  const mainFile = path.join(runDir, '最终设计稿.txt');
  const projectPath = path.join(runDir, '设计项目.orbit');
  const zipPath = path.join(runDir, '设计交付.zip');
  const restoreTarget = path.join(runDir, '恢复位置');
  const largeFile = path.join(runDir, '大型素材.bin');
  const canceledZip = path.join(runDir, '已取消.zip');
  await fs.writeFile(mainFile, '设计稿正文与交付说明。');
  await fs.mkdir(restoreTarget);
  const errors = [];
  const env = { ...process.env, FILE_ORBIT_TEST_STARTUP: 'ball', FILE_ORBIT_TEST_DATA: path.join(runDir, 'app-data') };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root], env });
  try {
    const page = await getMain(app);
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    await page.evaluate(() => window.orbit.invoke('set-window-mode', 'workspace'));

    // Scene templates prefill a useful structure and relation-specific quick notes.
    await page.locator('#new-menu-btn').click();
    await page.locator('[data-template="design"]').click();
    assert.equal(await page.locator('#project-title').inputValue(), '设计稿与切图交付');
    assert.match(await page.locator('#project-description').inputValue(), /可继续编辑的源稿/);
    await app.evaluate(({ dialog }, filename) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filename] }); }, mainFile);
    await page.locator('#main-drop').click();
    await page.locator('#file-editor .editor-filename').filter({ hasText: '最终设计稿.txt' }).waitFor();
    await page.locator('.note-chip').filter({ hasText: '可编辑设计源稿' }).click();
    assert.match(await page.locator('#file-note').inputValue(), /可编辑设计源稿/);

    // Saving adds a recent entry; reopening it restores the saved title.
    await app.evaluate(({ dialog }, filename) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: filename }); }, projectPath);
    await page.locator('#save-project').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('项目已保存'));
    await page.locator('#tab-delivery').click();
    await page.locator('#project-title').fill('尚未保存的标题');
    await page.locator('#open-menu-btn').click();
    assert.match(await page.locator('#topbar-menu').textContent(), /设计稿与切图交付/);
    await page.locator('[data-recent="0"]').click();
    await page.locator('#confirm-ok').click();
    await page.waitForFunction(() => document.querySelector('#project-title').value === '设计稿与切图交付');

    // fs.watch + debounce updates size/mtime, then reports and recovers a rename.
    await page.waitForFunction(() => document.querySelector('#draft-state').textContent.includes('已自动保存'));
    await fs.appendFile(mainFile, '\n外部编辑器新增内容。');
    await page.waitForFunction(() => document.querySelector('.file-meta')?.textContent.includes('磁盘已更新'));
    const watched = await page.evaluate(() => ({ size: project.files[0].size, modified: project.files[0].modified }));
    const stat = await fs.stat(mainFile);
    assert.equal(watched.size, stat.size);
    assert.ok(Math.abs(watched.modified - stat.mtimeMs) <= 1);
    await page.waitForFunction(() => document.querySelector('#draft-state').textContent.includes('已自动保存'));
    const movedFile = `${mainFile}.moved`;
    await fs.rename(mainFile, movedFile);
    await page.locator('.missing-tag').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.file-open').isDisabled(), true);
    await fs.rename(movedFile, mainFile);
    await page.waitForFunction(() => !document.querySelector('.missing-tag'));

    // Export, then import the same ZIP into a new directory as an editable project.
    await app.evaluate(({ dialog }, filename) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: filename }); }, zipPath);
    await page.locator('#export').click();
    await page.locator('#reveal').waitFor({ state: 'visible' });
    assert.ok((await fs.stat(zipPath)).size > 500);
    await app.evaluate(({ dialog }, payload) => {
      dialog.showOpenDialog = async (_window, options) => options.properties.includes('openDirectory')
        ? { canceled: false, filePaths: [payload.directory] }
        : { canceled: false, filePaths: [payload.zip] };
    }, { directory: restoreTarget, zip: zipPath });
    await page.locator('#open-menu-btn').click();
    await page.locator('[data-action="import"]').click();
    await page.locator('#confirm-ok').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('ZIP 已恢复到'));
    assert.equal(await page.locator('.file-row').count(), 1);
    const restoredPath = await page.evaluate(() => project.files[0].path);
    assert.ok(restoredPath.startsWith(restoreTarget));
    const restoredFolders = await fs.readdir(restoreTarget);
    assert.equal(restoredFolders.length, 1);
    const restoredDir = path.join(restoreTarget, restoredFolders[0]);
    const orbitFiles = (await fs.readdir(restoredDir)).filter(name => name.endsWith('.orbit'));
    assert.equal(orbitFiles.length, 1);
    const restoredProject = JSON.parse(await fs.readFile(path.join(restoredDir, orbitFiles[0]), 'utf8'));
    assert.equal(restoredProject.files[0].note, '可编辑设计源稿');

    // Cancel a real multi-file export after archiving has started.
    await fs.writeFile(largeFile, Buffer.alloc(48 * 1024 * 1024, 3));
    await app.evaluate(({ dialog }, filename) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filename] }); }, largeFile);
    await page.locator('#wheel [data-relation="data"]').click();
    await page.locator('#file-editor .editor-filename').filter({ hasText: '大型素材.bin' }).waitFor();
    await page.locator('#file-note').fill('大型素材取消测试');
    await page.locator('#settings').click();
    await page.locator('.settings-nav a[href="#settings-collection"]').click();
    await page.locator('[data-preference="compressionMode"]').selectOption('max');
    await page.waitForTimeout(350);
    assert.equal(JSON.parse(await fs.readFile(path.join(runDir, 'app-data', 'preferences.json'), 'utf8')).compressionMode, 'max');
    await page.locator('#settings-back').click();
    await app.evaluate(({ dialog }, filename) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: filename }); }, canceledZip);
    await page.locator('#export').click();
    await page.waitForFunction(() => /正在整理|正在写入/.test(document.querySelector('#progress span').textContent));
    await page.locator('#cancel-export').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('已取消打包导出'));
    assert.equal(await fs.stat(canceledZip).catch(() => null), null);
    assert.equal((await fs.readdir(runDir)).some(name => /^\.file-orbit-.*\.tmp$/.test(name)), false);

    // Clearing recent entries never deletes the underlying project.
    await page.locator('#open-menu-btn').click();
    await page.locator('[data-action="clear-recent"]').click();
    await page.locator('#open-menu-btn').click();
    assert.match(await page.locator('#topbar-menu').textContent(), /保存或打开项目后会显示在这里/);
    await fs.access(path.join(restoredDir, orbitFiles[0]));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', checks: ['scene templates and quick notes', 'recent project reopen and clear', 'fs.watch size/mtime refresh', 'missing file and recovery', 'ZIP export/import editable roundtrip', 'compression preference persistence', 'real export cancellation', 'no renderer errors'], work: runDir }));
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await app.close().catch(() => {});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
