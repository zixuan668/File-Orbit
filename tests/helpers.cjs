async function getPage(app, filename) {
  for (let i = 0; i < 100; i++) {
    const page = app.windows().find(window => window.url().endsWith('/' + filename));
    if (page) return page;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`没有找到 ${filename}：${app.windows().map(page => page.url()).join(', ')}`);
}
const getMain = app => getPage(app, 'index.html');
const getBall = app => getPage(app, 'ball.html');
const getPicker = app => getPage(app, 'picker.html');
module.exports = { getMain, getBall, getPicker };
