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

// Assert the exact payload on both supported surfaces. An unavailable clipboard must never report success.
async function copiedValue(app,page,success){
  await page.waitForFunction(message=>document.querySelector('#manual-copy')||
    document.querySelector('#toast').textContent.includes(message),success);
  const manual=page.locator('#manual-copy');
  if(!await manual.count())return app.evaluate(({clipboard})=>clipboard.readText());
  const value=await manual.evaluate(area=>{
    if(!area.readOnly||area.selectionStart!==0||area.selectionEnd!==area.value.length)
      throw Error('手动复制时应选中完整内容');
    return area.value;
  });
  console.log('Checked manual copy fallback instead of OS clipboard');
  await page.locator('#modal-close').click();
  return value;
}
module.exports.copiedValue=copiedValue;
