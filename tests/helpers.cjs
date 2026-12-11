async function getPage(app, filename) {
  for (let i = 0; i < 100; i++) {
    const page = app.windows().find(window => window.url().endsWith('/' + filename));
    if (page) return page;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`没有找到 ${filename}：${app.windows().map(page => page.url()).join(', ')}`);
}
const getMain = async app => {
  const page = await getPage(app, 'index.html');
  await page.locator('body[data-ready=true]').waitFor({state:'attached'});
  await page.waitForTimeout(350);
  const later = page.locator('#guide-invite-later');
  if (await later.isVisible().catch(() => false)) await later.click();
  const skip = page.locator('#guide-skip');
  if (await skip.isVisible().catch(() => false)) await skip.click();
  return page;
};
const getRawMain = app => getPage(app, 'index.html');
const getBall = app => getPage(app, 'ball.html');
const getPicker = app => getPage(app, 'picker.html');
module.exports = { getMain, getRawMain, getBall, getPicker };
