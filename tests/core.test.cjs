const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const archiver = require('archiver');
const path = require('node:path');
const crypto = require('node:crypto');
const yauzl = require('yauzl');
const { inspectPaths, inspectSmartPaths, validateProject, preflight, exportBundle, makeReadme, cleanName, bytes, assignArchivePaths, importBundleZip, shouldStoreEntry } = require('../src/core.cjs');
const base = path.resolve(__dirname, '../work/core-tests');
async function fixture() {
  await fs.mkdir(base, { recursive: true });
  const directory = await fs.mkdtemp(path.join(base, 'run-'));
  const main = path.join(directory, '报告 #最终版.txt');
  await fs.writeFile(main, '这是主文件，中文与 Unicode 字符。');
  const { accepted } = await inspectPaths([main], 'main');
  return { directory, main, project: { version: 1, title: '小组交付 <测试>', description: '第一行\n第二行 & 说明', files: accepted } };
}
function unzip(filename) {
  return new Promise((resolve, reject) => yauzl.open(filename, { lazyEntries: true }, (error, zip) => {
    if (error) return reject(error);
    const entries = {};
    zip.on('error', reject); zip.on('end', () => resolve(entries));
    zip.on('entry', entry => zip.openReadStream(entry, (error, stream) => {
      if (error) return reject(error);
      const parts = []; stream.on('data', part => parts.push(part)); stream.on('error', reject);
      stream.on('end', () => { entries[entry.fileName] = Buffer.concat(parts); zip.readEntry(); });
    })); zip.readEntry();
  }));
}
test('完整导出：保留原字节、中文名、同名文件、说明、哈希和离线链接', async () => {
  const { directory, main, project } = await fixture();
  for (const folder of ['a', 'b']) {
    await fs.mkdir(path.join(directory, folder));
    const filename = path.join(directory, folder, '数据 #1.csv');
    await fs.writeFile(filename, `${folder},样本\n1,2\n`);
    const inspected = await inspectPaths([filename], 'data');
    inspected.accepted[0].note = '<script>alert(1)</script>\n用于第 3 页';
    project.files.push(...inspected.accepted);
  }
  const original = await fs.readFile(main);
  const destination = path.join(directory, '交付包.zip');
  const progress = [];
  const result = await exportBundle(project, destination, value => progress.push(value.percent));
  assert.equal(result.count, 3); assert.equal(progress.at(-1), 100);
  const entries = await unzip(destination);
  assert.ok(entries['先看这里.html']); assert.ok(entries['README.txt']);
  const manifest = JSON.parse(entries['manifest.json']);
  assert.equal(Object.keys(entries).length, 6);
  assert.ok(manifest.files.some(f => f.archivePath.endsWith('数据 #1 (2).csv')));
  for (const file of manifest.files) {
    assert.equal(file.sha256, crypto.createHash('sha256').update(entries[file.archivePath]).digest('hex'));
    assert.ok(!file.path); assert.ok(!file.archivePath.includes('..'));
  }
  assert.deepEqual(await fs.readFile(main), original);
  const html = entries['先看这里.html'].toString('utf8');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('%23')); assert.ok(html.includes('第一行\n第二行 &amp; 说明'));
  assert.ok(!html.includes(directory));
});
test('文件已更新和已移动会被检查出来', async () => {
  const { project, main } = await fixture();
  await fs.appendFile(main, '更新');
  assert.deepEqual((await preflight(project)).changed, [path.basename(main)]);
  await fs.rename(main, main + '.moved');
  const missing = (await preflight(project)).missing;
  assert.equal(missing.length, 1);
  assert.equal(missing[0].name, path.basename(main));
  assert.equal(missing[0].id, project.files[0].id);
});
test('缺失文件导出失败，不改动既有交付包', async () => {
  const { directory, main, project } = await fixture();
  const destination = path.join(directory, 'existing.zip');
  await fs.writeFile(destination, 'existing'); await fs.rename(main, main + '.moved');
  await assert.rejects(exportBundle(project, destination), /移动或无法读取/);
  assert.equal(await fs.readFile(destination, 'utf8'), 'existing');
});
test('禁止覆盖原文件，导出必须有主文件', async () => {
  const { main, directory, project } = await fixture();
  await assert.rejects(exportBundle(project, main), /覆盖/);
  project.files[0].relation = 'data';
  await assert.rejects(exportBundle(project, path.join(directory, 'bad.zip')), /主文件/);
});
test('主文件拒绝文件夹；关联扇区可展开文件夹；无效路径与多个主文件仍拒绝', async () => {
  const { directory, main, project } = await fixture();
  const nested = path.join(directory, '材料包');
  await fs.mkdir(nested);
  await fs.writeFile(path.join(nested, '表1.csv'), 'a,b\n1,2\n');
  await fs.writeFile(path.join(nested, '.hidden.txt'), 'skip');
  await fs.mkdir(path.join(nested, '子目录'));
  await fs.writeFile(path.join(nested, '子目录', '图.png'), 'png');
  const asMain = await inspectPaths([directory, 'relative.txt', main], 'main');
  assert.equal(asMain.rejected.length, 2); assert.equal(asMain.accepted.length, 1);
  const asData = await inspectPaths([nested], 'data');
  assert.equal(asData.accepted.length, 2);
  assert.ok(asData.accepted.every(f => f.relation === 'data'));
  assert.ok(!asData.accepted.some(f => f.name.startsWith('.')));
  const result2 = await inspectPaths([main, main], 'main');
  assert.equal(result2.accepted.length, 1); assert.equal(result2.rejected.length, 1);
  project.files.push({ ...project.files[0], id: 'another' });
  assert.throws(() => validateProject(project), /一个主文件/);
});
test('拒绝篡改项目关系与重复 ID', async () => {
  const { project } = await fixture();
  const unsafe = structuredClone(project); unsafe.files[0].relation = '__proto__';
  assert.throws(() => validateProject(unsafe), /无效/);
  project.files.push({ ...project.files[0], relation: 'data' });
  assert.throws(() => validateProject(project), /无效/);
});
test('文件名与说明页安全转义', () => {
  assert.equal(cleanName('../x:y?.txt'), '.._x_y_.txt');
  assert.ok(cleanName('CON.txt').startsWith('文件_'));
  const html = makeReadme({ title: '<img src=x onerror=1>', description: 'x', createdAt: new Date().toISOString(), files: [] });
  assert.ok(!html.includes('<img')); assert.ok(html.includes('&lt;img'));
});

test('旧项目兼容，新标注校验并随交付保留，历史版本默认折叠', async () => {
  const { directory, project } = await fixture();
  const legacy = validateProject(project);
  assert.equal(legacy.includeHistory, true);
  assert.equal(legacy.files[0].status, 'unspecified');
  const f = project.files[0];
  f.status = 'final'; f.versionLabel = 'v2 <最终>'; f.contributor = '张同学 & 小组';
  const old = path.join(directory, '历史.txt'); await fs.writeFile(old, '旧版本');
  project.files.push(...(await inspectPaths([old], 'versions')).accepted);
  const destination = path.join(directory, 'metadata.zip');
  await exportBundle(project, destination);
  const entries = await unzip(destination), manifest = JSON.parse(entries['manifest.json']);
  assert.equal(manifest.files[0].status, 'final');
  assert.equal(manifest.files[0].versionLabel, f.versionLabel);
  assert.equal(manifest.files[0].contributor, f.contributor);
  assert.ok(Number.isFinite(Date.parse(manifest.files[0].modifiedAt)));
  const html = entries['先看这里.html'].toString('utf8');
  assert.match(html, /v2 &lt;最终&gt;/); assert.match(html, /张同学 &amp; 小组/);
  assert.match(html, /<details id="versions" class="history">/);
  assert.doesNotMatch(html, /<details[^>]*\bopen\b/);
  assert.match(entries['README.txt'].toString('utf8'), /已定稿/);
  f.status = '__proto__'; f.versionLabel = 'x'.repeat(100); f.contributor = 'y'.repeat(150);
  const normalized = validateProject(project).files[0];
  assert.equal(normalized.status, 'unspecified'); assert.equal(normalized.versionLabel.length,80); assert.equal(normalized.contributor.length,120);
});

test('排除历史版本只影响交付，失效历史路径不阻塞，仍禁止覆盖其原文件', async () => {
  const { directory, project } = await fixture();
  const old = path.join(directory, '旧报告.txt'); await fs.writeFile(old,'原始历史内容');
  project.files.push(...(await inspectPaths([old], 'versions')).accepted);
  project.includeHistory = false;
  await assert.rejects(exportBundle(project,old),/覆盖/);
  await fs.rename(old,old+'.moved');
  const destination = path.join(directory,'no-history.zip');
  const result = await exportBundle(project,destination);
  assert.equal(result.count,1); assert.equal(project.files.length,2);
  const entries = await unzip(destination), manifest = JSON.parse(entries['manifest.json']);
  assert.equal(manifest.omittedHistory,1); assert.equal(manifest.files.length,1);
  assert.ok(!Object.keys(entries).some(name=>name.includes('04_历史版本')));
  assert.match(entries['先看这里.html'].toString('utf8'), /不交付历史版本/);
  project.includeHistory=true;
  await assert.rejects(exportBundle(project,destination),/移动或无法读取/);
});

test('同名材料更新时，检查定位到具体文件 ID', async () => {
  const { directory, project } = await fixture();
  for (const dir of ['甲','乙']) {
    await fs.mkdir(path.join(directory,dir));
    const name=path.join(directory,dir,'相同.txt'); await fs.writeFile(name,dir);
    project.files.push(...(await inspectPaths([name],'data')).accepted);
  }
  await fs.appendFile(project.files[2].path,'新增');
  const result=await preflight(project);
  assert.deepEqual(result.changedFiles,[{id:project.files[2].id,name:'相同.txt'}]);
});
test('智能分类按扩展名与文件名关键词自动归类', async () => {
  const { directory } = await fixture();
  const batch = [
    ['课程设计终稿报告.docx', 'final doc'],
    ['课程设计_初稿.docx', 'old doc'],
    ['问卷统计数据.xlsx', 'csv'],
    ['界面架构图.png', 'png'],
    ['参考文献_Nielsen.pdf', 'pdf']
  ];
  const full = [];
  for (const [name, content] of batch) {
    const p = path.join(directory, name);
    await fs.writeFile(p, content);
    full.push(p);
  }
  const result = await inspectSmartPaths(full, false);
  const byName = Object.fromEntries(result.accepted.map(f => [f.name, f.relation]));
  assert.equal(byName['课程设计终稿报告.docx'], 'main');
  assert.equal(byName['课程设计_初稿.docx'], 'versions');
  assert.equal(byName['问卷统计数据.xlsx'], 'data');
  assert.equal(byName['界面架构图.png'], 'images');
  assert.equal(byName['参考文献_Nielsen.pdf'], 'references');
});

test('同批次重复路径与目录包含文件自动去重，大文件 GB 格式化与异常数值安全处理', async () => {
  const { directory, project } = await fixture();
  const sub = path.join(directory, '子集');
  await fs.mkdir(sub);
  const inside = path.join(sub, '统计.csv');
  await fs.writeFile(inside, 'k,v\n1,2\n');
  const deduped = await inspectPaths([inside, sub, inside], 'data');
  assert.equal(deduped.accepted.length, 1);
  assert.equal(deduped.rejected.length, 0);

  const doc = path.join(directory, '终稿报告.docx');
  await fs.writeFile(doc, 'docx');
  const smartDeduped = await inspectSmartPaths([doc, doc], false);
  assert.equal(smartDeduped.accepted.length, 1);
  assert.equal(smartDeduped.accepted[0].relation, 'main');

  assert.equal(bytes(2.5 * 1073741824), '2.50 GB');
  assert.equal(bytes(-100), '0 B');

  const dirty = structuredClone(project);
  dirty.files[0].size = -999;
  dirty.files[0].modified = Infinity;
  const cleaned = validateProject(dirty);
  assert.equal(cleaned.files[0].size, 0);
  assert.equal(cleaned.files[0].modified, 0);

  const planned = assignArchivePaths([
    { name: '同名.csv', relation: 'data' },
    { name: '同名.csv', relation: 'data' }
  ]);
  assert.notEqual(planned[0].archivePath, planned[1].archivePath);
  assert.ok(planned[1].archivePath.endsWith('同名 (2).csv'));
});

function zipMethods(filename) {
  return new Promise((resolve, reject) => yauzl.open(filename, { lazyEntries: true }, (error, zip) => {
    if (error) return reject(error);
    const methods = {};
    zip.on('error', reject);
    zip.on('end', () => resolve(methods));
    zip.on('entry', entry => { methods[entry.fileName] = entry.compressionMethod; zip.readEntry(); });
    zip.readEntry();
  }));
}
function makeZip(filename, entries) {
  return new Promise((resolve, reject) => {
    const output = fsSync.createWriteStream(filename);
    const archive = archiver('zip', { zlib: { level: 6 } });
    output.on('close', resolve);
    output.on('error', reject);
    archive.on('error', reject);
    archive.pipe(output);
    for (const [name, value] of Object.entries(entries)) archive.append(value, { name });
    archive.finalize().catch(reject);
  });
}

test('ZIP 交付包可恢复为可编辑项目，保留内容、关系、说明与元数据', async () => {
  const { directory, main, project } = await fixture();
  project.title = '二次修订测试';
  project.description = '恢复后继续修改';
  project.files[0].note = '最终正文';
  project.files[0].status = 'final';
  project.files[0].versionLabel = 'v3';
  const data = path.join(directory, '原始数据.csv');
  await fs.writeFile(data, 'name,value\n甲,1\n');
  const inspected = await inspectPaths([data], 'data');
  inspected.accepted[0].note = '用于第 2 节';
  inspected.accepted[0].contributor = '张同学';
  project.files.push(...inspected.accepted);
  const zip = path.join(directory, '可恢复.zip');
  await exportBundle(project, zip);
  const imported = await importBundleZip(zip, directory);
  assert.equal(imported.project.title, project.title);
  assert.equal(imported.project.description, project.description);
  assert.equal(imported.project.files.length, 2);
  const restoredMain = imported.project.files.find(file => file.relation === 'main');
  const restoredData = imported.project.files.find(file => file.relation === 'data');
  assert.equal(restoredMain.note, '最终正文');
  assert.equal(restoredMain.status, 'final');
  assert.equal(restoredMain.versionLabel, 'v3');
  assert.equal(restoredData.note, '用于第 2 节');
  assert.equal(restoredData.contributor, '张同学');
  assert.equal(await fs.readFile(restoredMain.path, 'utf8'), await fs.readFile(main, 'utf8'));
  assert.equal(await fs.readFile(restoredData.path, 'utf8'), 'name,value\n甲,1\n');
  assert.ok(restoredMain.path.startsWith(imported.extractDir));
  assert.deepEqual((await preflight(imported.project)).missing, []);
});

test('智能压缩、体积优先和仅打包策略使用预期的 ZIP 压缩方法', async () => {
  const { directory, project } = await fixture();
  const image = path.join(directory, '插图.png');
  await fs.writeFile(image, Buffer.alloc(4096, 7));
  project.files.push(...(await inspectPaths([image], 'images')).accepted);
  const outputs = {};
  for (const mode of ['smart', 'max', 'store']) {
    const destination = path.join(directory, `${mode}.zip`);
    await exportBundle(project, destination, () => {}, { compression: mode });
    outputs[mode] = await zipMethods(destination);
  }
  assert.ok(shouldStoreEntry('x.png', 'smart'));
  assert.ok(!shouldStoreEntry('x.txt', 'smart'));
  const mainEntry = Object.keys(outputs.smart).find(name => name.includes('00_主文件'));
  const imageEntry = Object.keys(outputs.smart).find(name => name.includes('02_插图素材'));
  assert.equal(outputs.smart[mainEntry], 8);
  assert.equal(outputs.smart[imageEntry], 0);
  assert.equal(outputs.max[imageEntry], 8);
  assert.equal(outputs.store[mainEntry], 0);
  assert.equal(outputs.store[imageEntry], 0);
});

test('导出开始前和进行中都可取消，不留下目标 ZIP 或临时残片', async () => {
  const { directory, project } = await fixture();
  const extra = path.join(directory, '数据.csv');
  await fs.writeFile(extra, 'a,b\n1,2\n');
  project.files.push(...(await inspectPaths([extra], 'data')).accepted);
  const first = path.join(directory, '开始前取消.zip');
  const pre = new AbortController(); pre.abort();
  await assert.rejects(exportBundle(project, first, () => {}, { signal: pre.signal }), error => error.code === 'EXPORT_CANCELED');
  assert.equal(await fs.stat(first).catch(() => null), null);
  const second = path.join(directory, '进行中取消.zip');
  const during = new AbortController();
  await assert.rejects(exportBundle(project, second, progress => { if (progress.percent > 0) during.abort(); }, { signal: during.signal }), error => error.code === 'EXPORT_CANCELED');
  assert.equal(await fs.stat(second).catch(() => null), null);
  assert.equal((await fs.readdir(directory)).some(name => /^\.file-orbit-.*\.tmp$/.test(name)), false);
});

test('ZIP 导入拒绝非交付包、损坏哈希和越界路径', async () => {
  const { directory } = await fixture();
  const plain = path.join(directory, '普通.zip');
  await makeZip(plain, { 'hello.txt': 'hello' });
  await assert.rejects(importBundleZip(plain, directory), /不是 File Orbit/);
  const baseManifest = { format: 'file-orbit-bundle', version: 1, title: '安全测试', description: '', files: [{ name: '报告.txt', relation: 'main', archivePath: '文件/00_主文件/报告.txt', size: 4, sha256: '0'.repeat(64), modifiedAt: new Date().toISOString() }] };
  const corrupt = path.join(directory, '哈希损坏.zip');
  await makeZip(corrupt, { 'manifest.json': JSON.stringify(baseManifest), '文件/00_主文件/报告.txt': 'data' });
  await assert.rejects(importBundleZip(corrupt, directory), /哈希校验不一致/);
  const traversalManifest = structuredClone(baseManifest);
  traversalManifest.files[0].archivePath = '../越界.txt';
  const traversal = path.join(directory, '越界.zip');
  await makeZip(traversal, { 'manifest.json': JSON.stringify(traversalManifest), '越界.txt': 'data' });
  await assert.rejects(importBundleZip(traversal, directory), /非法或重复/);
  assert.equal(await fs.stat(path.join(path.dirname(directory), '越界.txt')).catch(() => null), null);
});

test('自定义分类随项目保存，拒绝重复名称、越界关系和无效 ID', async () => {
  const catalog=require('../src/categories.js');
  const {project}=await fixture();
  const extra={id:'c_12345678',label:'访谈录音',color:'#4155aa',icon:'folder'};
  const categories=[...catalog.defaults,extra];
  const saved=validateProject({...project,categories});
  assert.deepEqual(saved.categories,categories);
  assert.throws(()=>validateProject({...project,categories:[...categories,extra]}));
  assert.throws(()=>validateProject({...project,categories:[...categories,{...extra,id:'c_87654321'}]}));
  assert.throws(()=>validateProject({...project,categories:[...categories,{...extra,id:'../outside',label:'其他'}]}));
  assert.throws(()=>validateProject({...project,files:[{...project.files[0],relation:extra.id}]}));
  assert.equal(catalog.sectors(categories).length,6);
  assert.equal(catalog.sectors([...categories,{...extra,id:'c_87654321',label:'录屏'}]).at(-1).id,'more');
});
test('启用自动编号时，导出不能覆盖等待期间已出现的同名 ZIP', async()=>{
  const {directory,project}=await fixture();
  const dest=path.join(directory,'existing.zip');
  await fs.writeFile(dest,'已有交付包');
  await assert.rejects(exportBundle(project,dest,()=>{},{noOverwrite:true}),/同名文件/);
  assert.equal(await fs.readFile(dest,'utf8'),'已有交付包');
});
test('旧版分类顺序与自定义名称保留，未知类型有独立归属',async()=>{
  const c=require('../src/categories.js');
  const rows=c.legacy({images:'图纸',data:'配套数据'},['images','versions','data','references']);
  assert.deepEqual(rows.map(item=>item.label),['图纸','历史版本','数据资料','参考文献','其他附件']);
  const {directory}=await fixture(),filename=path.join(directory,'附件.unusual');
  await fs.writeFile(filename,'未知类型');
  assert.equal((await inspectSmartPaths([filename],true)).accepted[0].relation,'other');
});
