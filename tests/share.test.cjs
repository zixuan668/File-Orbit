const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { ShareManager } = require('../src/share.cjs');

test('只读成果链接使用快照、支持下载并可在停止后失效', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'file-orbit-share-test-'));
  const manager = new ShareManager(path.join(dir, 'shares'));
  t.after(async () => { await manager.closeAll(); await fs.rm(dir, { recursive: true, force: true }); });
  const mainPath = path.join(dir, '课程报告.txt');
  const dataPath = path.join(dir, '统计表.csv');
  await fs.writeFile(mainPath, '原始主文件内容', 'utf8');
  await fs.writeFile(dataPath, '项目,数量\n材料,2\n', 'utf8');
  const project = {
    version: 1, title: '课程作业提交', description: '请先阅读主文件。', includeHistory: true,
    files: [
      { id: 'main-1', path: mainPath, relation: 'main', note: '阅读起点', status: 'final', size: 0, modified: 0 },
      { id: 'data-1', path: dataPath, relation: 'data', note: '统计数据', status: 'final', size: 0, modified: 0 }
    ]
  };
  const share = await manager.create(project, { accent: 'violet', categoryLabels: { data: '实验数据' } });
  assert.match(share.url, /^http:\/\/(?:\d{1,3}\.){3}\d{1,3}:\d+\/[A-Za-z0-9_-]+\/$/);
  const response = await fetch(share.url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /课程作业提交/);
  assert.match(html, /实验数据/);
  assert.match(html, /请先阅读主文件/);
  assert.ok(!html.includes(dir));
  const fileUrl = new URL('文件/00_主文件/课程报告.txt', share.url);
  const fileResponse = await fetch(fileUrl);
  assert.equal(fileResponse.status, 200);
  assert.match(fileResponse.headers.get('content-disposition'), /attachment/);
  assert.equal(await fileResponse.text(), '原始主文件内容');
  await fs.writeFile(mainPath, '分享生成后的修改', 'utf8');
  const snapshotResponse = await fetch(fileUrl);
  assert.equal(await snapshotResponse.text(), '原始主文件内容');
  const head = await fetch(share.url, { method: 'HEAD' });
  assert.equal(head.status, 200);
  await manager.stop(share.id);
  let unavailable = false;
  try { const stopped = await fetch(share.url); unavailable = stopped.status === 404; }
  catch { unavailable = true; }
  assert.equal(unavailable, true);
});
