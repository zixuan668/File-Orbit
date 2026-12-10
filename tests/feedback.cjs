const { _electron: electron } = require('playwright');
const { getRawMain, getBall } = require('./helpers.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

async function run() {
  const root = path.resolve(__dirname, '..');
  const dir = await fs.mkdtemp(path.join(root, 'work/feedback-'));
  const mainFile = path.join(dir, '课程报告.txt');
  const dataFile = path.join(dir, '实验数据.csv');
  await fs.writeFile(mainFile, '报告正文');
  await fs.writeFile(dataFile, '项目,数量\n材料,2\n');
  const env = { ...process.env, FILE_ORBIT_TEST_DATA: path.join(dir, 'app-data') };
  delete env.ELECTRON_RUN_AS_NODE;
  let app = await electron.launch({ args: [root], env });
  const errors = [];
  try {
    const page = await getRawMain(app);
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
    await page.evaluate(() => window.orbit.invoke('set-window-mode', 'workspace'));
    await page.locator('#onboarding-start').waitFor({ state: 'visible' });
    assert.match(await page.locator('#modal-title').innerText(), /欢迎使用 File Orbit/);
    assert.equal(await page.locator('.guide-step').count(), 4);
    await page.locator('#onboarding-start').click();
    await page.waitForFunction(() => preferences.onboardingSeen === true);

    await page.locator('#settings').click();
    await page.locator('[data-preference="themeMode"]').selectOption('dark');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.locator('[data-category-label="data"]').fill('实验数据');
    await page.locator('[data-category-label="images"]').fill('展示图片');
    await page.locator('[data-category-label="images"]').press('Tab');
    await page.waitForFunction(() => preferences.categoryLabels.data === '实验数据' && preferences.categoryLabels.images === '展示图片');
    await page.locator('[data-category-position="0"]').selectOption('images');
    await page.waitForFunction(() => preferences.categoryOrder[0] === 'images' && preferences.categoryOrder[1] === 'data');
    await page.screenshot({ path: path.join(dir, '深色设置.png') });
    await page.locator('#settings-back').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('#wheel g:has([data-relation="images"]) .sector-label').textContent(), '展示图片');
    assert.equal(await page.locator('#wheel g:has([data-relation="data"]) .sector-label').textContent(), '实验数据');
    assert.deepEqual(await page.locator('#wheel .sector').evaluateAll(nodes => nodes.map(node => node.dataset.relation)), ['images', 'data', 'references', 'versions']);
    assert.match(await page.locator('#relation-nav').innerText(), /实验数据/);

    await app.evaluate(({ dialog }, filename) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filename] }); }, mainFile);
    await page.locator('#main-drop').click();
    await page.locator('#file-note').fill('先阅读主文件');
    await page.locator('#file-status [data-status="final"]').click();
    await app.evaluate(({ dialog }, filename) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filename] }); }, dataFile);
    await page.locator('#wheel [data-relation="data"]').click();
    const mainRow = page.locator('.file-row').filter({ hasText: '课程报告.txt' });
    const dataRow = page.locator('.file-row').filter({ hasText: '实验数据.csv' });
    assert.equal(await mainRow.evaluate(node => node.classList.contains('status-final')), true);
    assert.equal(await dataRow.evaluate(node => node.classList.contains('status-unspecified')), true);
    assert.equal(await dataRow.locator('.file-remove svg').count(), 1);
    assert.notEqual(await mainRow.evaluate(node => getComputedStyle(node).backgroundColor), await dataRow.evaluate(node => getComputedStyle(node).backgroundColor));
    await dataRow.click();
    await page.locator('#file-note').fill('配套实验数据');
    await page.locator('#file-note').press('Tab');
    await page.waitForFunction(() => project.files.find(file => file.name === '实验数据.csv')?.note === '配套实验数据');
    await page.locator('#file-status [data-status="final"]').click();
    await page.locator('#project-title').fill('课程作业提交');
    await page.locator('#project-description').fill('先阅读报告，再核对实验数据。');
    await page.locator('#preview').click();
    await page.frameLocator('iframe').locator('h2').filter({ hasText: '实验数据' }).waitFor();
    await page.locator('#modal-close').click();

    await page.locator('#share-link').click();
    await page.locator('.share-result').waitFor({ state: 'visible' });
    const shareUrl = await page.locator('#share-url').inputValue();
    const response = await fetch(shareUrl);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /课程作业提交/);
    assert.match(html, /实验数据/);
    assert.match(await page.locator('#share-link').innerText(), /查看只读链接/);
    await page.screenshot({ path: path.join(dir, '只读链接.png') });
    await page.locator('#stop-share').click();
    await page.waitForFunction(() => currentShare === null);
    let stopped = false;
    try { stopped = (await fetch(shareUrl)).status === 404; } catch { stopped = true; }
    assert.equal(stopped, true);

    await page.locator('#compact').click();
    const ball = await getBall(app);
    await ball.locator('#ball').waitFor({ state: 'visible' });
    await ball.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.equal(await ball.locator('html').getAttribute('data-theme'), 'dark');
    await ball.locator('#ball').click();
    await page.waitForFunction(() => document.body.classList.contains('is-floating'));
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('#wheel g:has([data-relation="data"]) .sector-label').textContent(), '实验数据');
    await page.screenshot({ path: path.join(dir, '深色圆盘.png') });
    await page.locator('#open-workspace').click();
    await page.locator('#help').click();
    assert.equal(await page.locator('#modal-title').innerText(), '使用 File Orbit');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', checks: ['first-run onboarding', 'dark theme across windows', 'custom category names and order', 'status colors and SVG icons', 'preview custom categories', 'readonly share lifecycle', 'help remains available'], screenshots: dir }));
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await app.close().catch(() => {});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
