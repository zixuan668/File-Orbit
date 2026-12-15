const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');
const archiver = require('archiver');
const yauzl = require('yauzl');

const categories=require('./categories.js');
function relationsFor(rows) {
  if (!rows) return RELATIONS;
  return {main:RELATIONS.main,...Object.fromEntries(categories.parse(rows).map((c,i)=>[c.id,{
    label:c.label, folder:String(i+1).padStart(2,'0')+'_'+cleanName(c.label), icon:c.icon
  }]))};
}
const RELATIONS = {
  other:{label:'其他附件',folder:'05_其他附件'},
  main: { label: '主文件', folder: '00_主文件', hint: '从这个文件开始阅读' },
  data: { label: '配套数据', folder: '01_配套数据', hint: '支撑主文件的数据、表格与计算' },
  images: { label: '插图素材', folder: '02_插图素材', hint: '主文件使用的图片与截图' },
  references: { label: '参考来源', folder: '03_参考来源', hint: '用于查阅的资料与来源' },
  versions: { label: '历史版本', folder: '04_历史版本', hint: '仅供对照，请勿误用为最终文件' }
};
const STATUSES = { unspecified: '未标注', draft: '草稿', needsChanges: '待修改', final: '已定稿' };
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function cleanName(value) {
  let name = String(value).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '').slice(0, 140);
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) name = `文件_${name || '未命名'}`;
  return name;
}
function validateProject(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.files) || raw.files.length > 2000) throw new Error('这不是有效的 File Orbit 项目文件。');
  const rows=raw.categories===undefined?undefined:categories.parse(raw.categories);
  const relations=relationsFor(rows);
  const ids = new Set();
  const files = raw.files.map(file => {
    if (!file || typeof file.id !== 'string' || !file.id || ids.has(file.id) || typeof file.path !== 'string' || !path.isAbsolute(file.path) || !path.basename(path.resolve(file.path)) || !Object.hasOwn(relations, file.relation)) throw new Error('项目中的文件信息不完整或关系类型无效。');
    ids.add(file.id);
    const size = Number(file.size), modified = Number(file.modified);
    return { id: file.id, path: file.path, name: path.basename(file.path), relation: file.relation,
      note: String(file.note || '').slice(0, 4000), status: Object.hasOwn(STATUSES, file.status) ? file.status : 'unspecified', versionLabel: String(file.versionLabel || '').slice(0, 80), contributor: String(file.contributor || '').slice(0, 120), size: Number.isFinite(size) && size >= 0 ? size : 0, modified: Number.isFinite(modified) && modified >= 0 ? modified : 0 };
  });
  if (files.filter(f => f.relation === 'main').length > 1) throw new Error('每个项目只能有一个主文件。');
  return { version: 1, ...(rows?{categories:rows}:{}), ...(['course','thesis','design','experiment','delivery','custom'].includes(raw.scene)?{scene:raw.scene}:{}), title: String(raw.title || '未命名交付包').slice(0, 120), description: String(raw.description || '').slice(0, 6000), includeHistory: raw.includeHistory !== false, files };
}
const MAX_PROJECT_FILES = 2000;
const MAX_FOLDER_DEPTH = 8;
function pushFile(accepted, rejected, source, relation, stat, seen) {
  const resolved = path.resolve(source);
  const key = resolved.toLowerCase();
  if (seen && seen.has(key)) return true;
  if (accepted.length >= MAX_PROJECT_FILES) {
    rejected.push({ name: path.basename(source), reason: '已达到 2000 个文件上限' });
    return false;
  }
  if (seen) seen.add(key);
  accepted.push({ id: crypto.randomUUID(), path: resolved, name: path.basename(resolved), relation, note: '', size: stat.size, modified: stat.mtimeMs });
  return true;
}
async function walkDirectory(directory, relation, accepted, rejected, depth, seen) {
  if (depth > MAX_FOLDER_DEPTH) {
    rejected.push({ name: path.basename(directory), reason: '文件夹层级过深，已跳过' });
    return;
  }
  let entries;
  try { entries = await fsp.readdir(directory, { withFileTypes: true }); }
  catch (error) { rejected.push({ name: path.basename(directory), reason: error.message || '无法读取文件夹' }); return; }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'Thumbs.db' || entry.name === 'desktop.ini') continue;
    const full = path.join(directory, entry.name);
    try {
      if (entry.isDirectory()) {
        if (accepted.length >= MAX_PROJECT_FILES) { rejected.push({ name: entry.name, reason: '已达到 2000 个文件上限' }); return; }
        await walkDirectory(full, relation, accepted, rejected, depth + 1, seen);
      } else if (entry.isFile()) {
        const stat = await fsp.stat(full);
        if (!pushFile(accepted, rejected, full, relation, stat, seen) && accepted.length >= MAX_PROJECT_FILES) return;
      }
    } catch (error) { rejected.push({ name: entry.name, reason: error.message || '无法读取' }); }
  }
}
async function inspectPaths(paths, relation) {
  if (relation!=='main' && !categories.validId(relation) || !Array.isArray(paths)) throw new Error('无效的文件选择。');
  const accepted = [], rejected = [], seen = new Set();
  for (const source of paths.slice(0, MAX_PROJECT_FILES)) {
    try {
      if (typeof source !== 'string' || !path.isAbsolute(source)) throw new Error('路径无效');
      const resolved = path.resolve(source);
      const stat = await fsp.stat(resolved);
      if (stat.isDirectory()) {
        if (relation === 'main') throw new Error('主文件请选择单个文件，不能使用文件夹');
        const before = accepted.length, seenBefore = seen.size;
        await walkDirectory(resolved, relation, accepted, rejected, 0, seen);
        if (accepted.length === before && seen.size === seenBefore) {
          const entries = await fsp.readdir(resolved, { withFileTypes: true }).catch(() => []);
          const hasMatchedExisting = entries.some(e => e.isFile() && seen.has(path.resolve(resolved, e.name).toLowerCase()));
          if (!hasMatchedExisting) rejected.push({ name: path.basename(resolved), reason: '文件夹内没有可添加的文件' });
        }
      } else if (stat.isFile()) {
        if (relation === 'main' && accepted.length) throw new Error('主文件一次只能选择一个');
        pushFile(accepted, rejected, resolved, relation, stat, seen);
      } else throw new Error('不是可添加的文件');
    } catch (error) { rejected.push({ name: path.basename(String(source)), reason: error.message }); }
  }
  return { accepted, rejected };
}
const SMART_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.tif', '.tiff', '.psd', '.ai', '.fig', '.eps', '.ico']);
const SMART_DATA_EXTS = new Set(['.xlsx', '.xls', '.csv', '.tsv', '.json', '.xml', '.sav', '.dta', '.mat', '.sql', '.db', '.parquet', '.py', '.r', '.ipynb', '.ods']);
const SMART_DOC_EXTS = new Set(['.docx', '.doc', '.pptx', '.ppt', '.pdf', '.md', '.txt', '.wps', '.rtf', '.odt']);
const SMART_HISTORY_RE = /(?:旧版|旧稿|初稿|备份|历史|修改前|草稿|留档|backup|old|draft|bak)(?:[\s._\-()（）0-9]|$)|\bv0(?:[._\-0-9]|$)/i;
const SMART_REF_RE = /(?:参考|文献|论文|标准|规范|资料|来源|指南|手册|教材|reference|paper|spec|guide)|\bref(?:[\s._\-0-9]|$)/i;
const SMART_MAIN_RE = /(?:终稿|最终|定稿|报告|正文|汇报|答辩|方案|说明书|final|main|report)/i;
function classifySingleFile(name) {
  const ext = path.extname(name).toLowerCase();
  const stem = path.basename(name, ext);
  if (SMART_HISTORY_RE.test(stem)) return 'versions';
  if (SMART_IMAGE_EXTS.has(ext)) return 'images';
  if (SMART_DATA_EXTS.has(ext)) return 'data';
  if (SMART_REF_RE.test(stem)) return 'references';
  if (SMART_DOC_EXTS.has(ext)) return 'doc';
  return 'other';
}
function docScore(file) {
  const ext = path.extname(file.name).toLowerCase();
  const stem = path.basename(file.name, ext);
  let score = 0;
  if (SMART_MAIN_RE.test(stem)) score += 100;
  if (['.docx', '.doc', '.pptx', '.ppt', '.wps'].includes(ext)) score += 30;
  else if (ext === '.pdf') score += 20;
  else if (['.md', '.txt'].includes(ext)) score += 10;
  return score;
}
async function inspectSmartPaths(paths, hasMain = false) {
  if (!Array.isArray(paths)) throw new Error('无效的文件选择。');
  const raw = await inspectPaths(paths, 'data');
  const accepted = raw.accepted || [], rejected = raw.rejected || [];
  const docCandidates = [];
  for (const file of accepted) {
    const kind = classifySingleFile(file.name);
    if (kind === 'doc') docCandidates.push(file);
    else file.relation = kind;
  }
  let chosenMain = null;
  if (!hasMain && docCandidates.length) {
    docCandidates.sort((a, b) => (docScore(b) - docScore(a)) || (b.modified - a.modified));
    chosenMain = docCandidates.shift();
    chosenMain.relation = 'main';
  }
  const mainPrefix = chosenMain ? path.basename(chosenMain.name, path.extname(chosenMain.name)).replace(/[_\-\s]*(?:终稿|最终|定稿|v\d[\d.]*|final|\d+)$/i, '').trim() : '';
  for (const doc of docCandidates) {
    const stem = path.basename(doc.name, path.extname(doc.name));
    if (mainPrefix.length >= 3 && stem.startsWith(mainPrefix) && doc.modified < chosenMain.modified) doc.relation = 'versions';
    else doc.relation = 'references';
  }
  return { accepted, rejected };
}
async function inspectRelink(source) {
  if (typeof source !== 'string' || !path.isAbsolute(source)) throw new Error('路径无效');
  const resolved = path.resolve(source);
  const stat = await fsp.stat(resolved);
  if (!stat.isFile()) throw new Error('请选择一个文件重新定位');
  return { path: resolved, name: path.basename(resolved), size: stat.size, modified: stat.mtimeMs };
}
async function preflight(raw) {
  const project = validateProject(raw);
  const missing = [], changed = [], changedFiles = [];
  for (const file of project.files) {
    try {
      const stat = await fsp.stat(file.path);
      if (!stat.isFile()) throw new Error('不是文件');
      const handle = await fsp.open(file.path, 'r');
      await handle.close();
      if (stat.size !== file.size || Math.abs(stat.mtimeMs - file.modified) > 1) { changed.push(file.name); changedFiles.push({ id: file.id, name: file.name }); }
    } catch { missing.push({ id: file.id, name: file.name, path: file.path }); }
  }
  return { missing, changed, changedFiles };
}
function deliveryProject(raw) { const project = validateProject(raw); return { ...project, files: project.files.filter(f => project.includeHistory || f.relation !== 'versions') }; }
function assignArchivePaths(files,rows) {
  const relations=relationsFor(rows);
  const names = new Set();
  return files.map(file => {
    let filename = cleanName(file.name), count = 1;
    const parsed = path.parse(filename);
    while (names.has(`${file.relation}/${filename}`.toLowerCase())) filename = `${parsed.name} (${++count})${parsed.ext}`;
    names.add(`${file.relation}/${filename}`.toLowerCase());
    return { ...file, archivePath: `文件/${relations[file.relation].folder}/${filename}` };
  });
}
const bytes = raw => {
  const n = Number.isFinite(Number(raw)) && Number(raw) >= 0 ? Number(raw) : 0;
  return n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
};
function makeReadme(manifest) {
  const categoryLabels = manifest.categoryLabels && typeof manifest.categoryLabels === 'object' ? manifest.categoryLabels : {};
  const relations = manifest.categories ? relationsFor(manifest.categories) : Object.fromEntries(Object.entries(RELATIONS).map(([key, info]) => [key, { ...info, label: key !== 'main' && typeof categoryLabels[key] === 'string' && categoryLabels[key].trim() ? categoryLabels[key].trim().slice(0, 12) : info.label }]));
  return require('./readme.cjs').render(manifest, { RELATIONS: relations, STATUSES, escapeHtml, bytes });
}
const ALREADY_COMPRESSED_EXTS = new Set(['.zip', '.7z', '.rar', '.gz', '.tgz', '.bz2', '.xz', '.zst', '.mp4', '.m4v', '.mov', '.mkv', '.avi', '.webm', '.wmv', '.flv', '.mp3', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.docx', '.xlsx', '.pptx', '.epub', '.jar', '.whl']);
function shouldStoreEntry(filename, mode = 'smart') {
  if (mode === 'store') return true;
  if (mode === 'max') return false;
  return ALREADY_COMPRESSED_EXTS.has(path.extname(String(filename || '')).toLowerCase());
}
function makeCancelError() {
  const err = new Error('已取消打包导出');
  err.code = 'EXPORT_CANCELED';
  return err;
}
async function exportBundle(raw, destination, onProgress = () => {}, options = {}) {
  const signal = options?.signal;
  const compressionMode = ['smart', 'max', 'store'].includes(options?.compression || raw?.compression) ? (options?.compression || raw?.compression) : 'smart';
  const throwIfAborted = () => { if (signal?.aborted) throw makeCancelError(); };
  throwIfAborted();
  const sourceProject = validateProject(raw);
  const project = deliveryProject(sourceProject);
  const categoryLabels = project.categories ? categories.labels(project.categories) : Object.fromEntries(Object.keys(RELATIONS).filter(key => key !== 'main').map(key => [key, typeof raw?.categoryLabels?.[key] === 'string' && raw.categoryLabels[key].trim() ? raw.categoryLabels[key].trim().slice(0, 12) : RELATIONS[key].label]));
  if (project.files.filter(f => f.relation === 'main').length !== 1) throw new Error('请先设置一个主文件。');
  const check = await preflight(project);
  if (check.missing.length) throw new Error(`以下文件已移动或无法读取：${check.missing.map(f => f.name).join('、')}。请重新定位或移除后导出。`);
  const outputPath = path.resolve(destination);
  if (sourceProject.files.some(f => f.path.toLowerCase() === outputPath.toLowerCase())) throw new Error('导出位置不能覆盖项目中的原文件。');
  const scratch = await fsp.mkdtemp(path.join(os.tmpdir(), 'file-orbit-'));
  const partial = path.join(path.dirname(outputPath), `.file-orbit-${crypto.randomUUID()}.tmp`);
  const manifest = { format: 'file-orbit-bundle', version: 1, categories:project.categories, scene:project.scene, title: project.title, description: project.description, createdAt: new Date().toISOString(), omittedHistory: sourceProject.files.length - project.files.length, categoryLabels, files: [] };
  try {
    const plannedFiles = assignArchivePaths(project.files,project.categories);
    for (const [index, file] of plannedFiles.entries()) {
      throwIfAborted();
      const stat = await fsp.stat(file.path);
      const archivePath = file.archivePath;
      const snapshot = path.join(scratch, `${index}.bin`);
      const hash = crypto.createHash('sha256');
      const hashing = new Transform({ transform(chunk, encoding, done) { hash.update(chunk); done(null, chunk); } });
      try {
        if (signal) await pipeline(fs.createReadStream(file.path), hashing, fs.createWriteStream(snapshot), { signal });
        else await pipeline(fs.createReadStream(file.path), hashing, fs.createWriteStream(snapshot));
      } catch (err) {
        if (signal?.aborted || err?.name === 'AbortError' || err?.code === 'ABORT_ERR') throw makeCancelError();
        throw err;
      }
      const after = await fsp.stat(file.path);
      const copied = await fsp.stat(snapshot);
      if (after.size !== stat.size || after.mtimeMs !== stat.mtimeMs || copied.size !== stat.size) throw new Error(`“${file.name}”在打包过程中发生变化，请保存文件后重试。`);
      manifest.files.push({ name: file.name, relation: file.relation, relationLabel: categoryLabels[file.relation] || RELATIONS[file.relation].label, note: file.note, status: file.status, versionLabel: file.versionLabel, contributor: file.contributor, modifiedAt: new Date(stat.mtimeMs).toISOString(), size: copied.size, archivePath, sha256: hash.digest('hex') });
      onProgress({ percent: Math.round(((index + 1) / project.files.length) * 70), message: `正在整理 ${file.name}` });
    }
    throwIfAborted();
    const html = makeReadme({ ...manifest, accent: raw?.accent });
    const zlibLevel = compressionMode === 'max' ? 9 : compressionMode === 'store' ? 0 : 6;
    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(partial, { flags: 'wx' });
      const archive = archiver('zip', { zlib: { level: zlibLevel } });
      const onAbort = () => {
        try { archive.abort(); } catch {}
        try { output.destroy(); } catch {}
        reject(makeCancelError());
      };
      if (signal) {
        if (signal.aborted) { onAbort(); return; }
        signal.addEventListener('abort', onAbort, { once: true });
      }
      const cleanup = () => { if (signal) signal.removeEventListener('abort', onAbort); };
      output.on('close', () => { cleanup(); if (signal?.aborted) reject(makeCancelError()); else resolve(); });
      output.on('error', err => { cleanup(); reject(signal?.aborted ? makeCancelError() : err); });
      archive.on('error', error => { cleanup(); output.destroy(); reject(signal?.aborted ? makeCancelError() : error); });
      archive.on('warning', error => { cleanup(); output.destroy(); archive.abort(); reject(signal?.aborted ? makeCancelError() : error); });
      archive.on('progress', data => {
        if (!signal?.aborted && data?.entries?.total) {
          const ratio = Math.min(1, data.entries.processed / data.entries.total);
          onProgress({ percent: Math.min(99, 70 + Math.round(ratio * 28)), message: '正在写入 ZIP 文件包…' });
        }
      });
      archive.pipe(output);
      archive.append(html, { name: '先看这里.html' });
      archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
      archive.append(`请完整解压后打开“先看这里.html”。\r\n\r\n${project.title}\r\n${project.description}\r\n\r\n${manifest.files.map(f => `${f.relationLabel} | ${f.archivePath}\r\n状态：${f.relation === 'versions' ? '历史版本' : STATUSES[f.status] || '未标注'}；版本：${f.versionLabel || '未填写'}；整理人：${f.contributor || '未填写'}；源文件修改时间：${f.modifiedAt}\r\n说明：${f.note || '未填写'}\r\n`).join('\r\n')}`, { name: 'README.txt' });
      manifest.files.forEach((file, index) => archive.file(path.join(scratch, `${index}.bin`), { name: file.archivePath, store: shouldStoreEntry(file.name, compressionMode) }));
      archive.finalize().catch(err => { cleanup(); reject(signal?.aborted ? makeCancelError() : err); });
    });
    throwIfAborted();
    if(options.noOverwrite){
      // Publish exclusively so a concurrent save cannot overwrite an existing archive.
      try{await fsp.link(partial,outputPath);}
      catch(error){
        if(error.code==='EEXIST')throw Error('导出时出现同名文件，请重新选择保存位置');
        if(!['EPERM','ENOSYS','EOPNOTSUPP','ENOTSUP','EXDEV'].includes(error.code))throw error;
        await fsp.copyFile(partial,outputPath,fs.constants.COPYFILE_EXCL);
      }
    }else await fsp.rename(partial, outputPath);
    onProgress({ percent: 100, message: '文件与说明已一起打包' });
    return { path: outputPath, count: manifest.files.length, size: (await fsp.stat(outputPath)).size };
  } finally {
    await fsp.rm(scratch, { recursive: true, force: true });
    await fsp.rm(partial, { force: true });
  }
}

function openZip(zipPath) {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true, autoClose: false }, (err, zip) => {
      if (err) reject(new Error('无法读取该 ZIP 压缩包，文件可能已损坏。'));
      else resolve(zip);
    });
  });
}

function openZipReadStream(zip, entry) {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (err, stream) => {
      if (err) reject(err);
      else resolve(stream);
    });
  });
}

async function iterateZip(zipPath, handler) {
  const zip = await openZip(zipPath);
  try {
    await new Promise((resolve, reject) => {
      let settled = false;
      const fail = err => { if (!settled) { settled = true; reject(err); } };
      zip.on('error', fail);
      zip.on('end', () => { if (!settled) { settled = true; resolve(); } });
      zip.on('entry', entry => {
        Promise.resolve(handler(zip, entry)).then(stop => {
          if (settled) return;
          if (stop === true) { settled = true; resolve(); }
          else zip.readEntry();
        }, fail);
      });
      zip.readEntry();
    });
  } finally {
    try { zip.close(); } catch {}
  }
}

async function peekBundleManifest(zipPath) {
  if (typeof zipPath !== 'string' || !path.isAbsolute(zipPath)) throw new Error('ZIP 文件路径无效。');
  let manifest = null;
  await iterateZip(path.resolve(zipPath), async (zip, entry) => {
    const normalized = String(entry.fileName || '').replace(/\\/g, '/');
    if (normalized !== 'manifest.json') return false;
    if (entry.uncompressedSize > 10 * 1024 * 1024) throw new Error('交付清单过大，无法导入。');
    const stream = await openZipReadStream(zip, entry);
    const chunks = [];
    let total = 0;
    for await (const chunk of stream) {
      total += chunk.length;
      if (total > 10 * 1024 * 1024) throw new Error('交付清单过大，无法导入。');
      chunks.push(chunk);
    }
    try { manifest = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw new Error('交付包中的 manifest.json 格式损坏。'); }
    return true;
  });
  if (!manifest || manifest.format !== 'file-orbit-bundle' || !Array.isArray(manifest.files) || manifest.files.length > MAX_PROJECT_FILES) {
    throw new Error('该 ZIP 不是 File Orbit 导出的交付包（未找到有效的 manifest.json）。');
  }
  return manifest;
}

async function importBundleZip(zipPath, targetParentDir) {
  if (typeof targetParentDir !== 'string' || !path.isAbsolute(targetParentDir)) throw new Error('解压目标目录无效。');
  const resolvedZip = path.resolve(zipPath);
  const parentRoot = path.resolve(targetParentDir);
  const parentStat = await fsp.stat(parentRoot).catch(() => null);
  if (!parentStat || !parentStat.isDirectory()) throw new Error('选择的解压目标文件夹不存在。');
  const manifest = await peekBundleManifest(resolvedZip);
  const bundleRelations=relationsFor(manifest.categories);
  const baseFolder = `${cleanName(manifest.title || path.basename(resolvedZip, path.extname(resolvedZip)))}_恢复材料`;
  let extractDir = path.join(parentRoot, baseFolder);
  let suffix = 1;
  while (fs.existsSync(extractDir)) {
    extractDir = path.join(parentRoot, `${baseFolder} (${++suffix})`);
  }
  await fsp.mkdir(extractDir, { recursive: true });
  const safePrefix = path.resolve(extractDir) + path.sep;
  const expectedByArchive = new Map();
  for (const [index, item] of manifest.files.entries()) {
    if (!item || typeof item.archivePath !== 'string' || !Object.hasOwn(bundleRelations, item.relation) || !/^[a-f0-9]{64}$/i.test(String(item.sha256 || '')) || !Number.isSafeInteger(Number(item.size)) || Number(item.size) < 0) {
      await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => {});
      throw new Error('交付包清单中的文件记录不完整。');
    }
    const key = item.archivePath.replace(/\\/g, '/');
    const segments = key.split('/');
    if (!key || key.startsWith('/') || /^[a-z]:/i.test(key) || key.includes('\0') || segments.some(part => !part || part === '.' || part === '..') || expectedByArchive.has(key) || expectedByArchive.has(key.toLowerCase())) {
      await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => {});
      throw new Error('交付包清单包含非法或重复的归档路径。');
    }
    expectedByArchive.set(key, { index, item });
    expectedByArchive.set(key.toLowerCase(), { index, item });
  }
  const extracted = new Map();
  try {
    await iterateZip(resolvedZip, async (zip, entry) => {
      if (/\/$/.test(entry.fileName)) return false;
      const key = String(entry.fileName || '').replace(/\\/g, '/');
      const target = expectedByArchive.get(key);
      if (!target) return false;
      if ((entry.generalPurposeBitFlag & 1) !== 0) throw new Error('暂不支持导入带密码加密的交付包。');
      if (Number(entry.uncompressedSize) !== Number(target.item.size)) throw new Error(`文件“${target.item.name || path.basename(key)}”的大小与清单不一致，压缩包可能已损坏。`);
      const destPath = path.resolve(extractDir, ...key.split('/'));
      if (!destPath.startsWith(safePrefix)) throw new Error('压缩包内包含越界路径，已阻止解压。');
      await fsp.mkdir(path.dirname(destPath), { recursive: true });
      const readStream = await openZipReadStream(zip, entry);
      const hash = crypto.createHash('sha256');
      const hashing = new Transform({ transform(chunk, _enc, done) { hash.update(chunk); done(null, chunk); } });
      await pipeline(readStream, hashing, fs.createWriteStream(destPath, { flags: 'wx' }));
      if (hash.digest('hex') !== String(target.item.sha256).toLowerCase()) {
        throw new Error(`文件“${target.item.name || path.basename(destPath)}”哈希校验不一致，压缩包可能已损坏。`);
      }
      const parsedTime = Date.parse(target.item.modifiedAt);
      if (Number.isFinite(parsedTime) && parsedTime > 0) {
        const dt = new Date(parsedTime);
        await fsp.utimes(destPath, dt, dt).catch(() => {});
      }
      const stat = await fsp.stat(destPath);
      extracted.set(target.index, {
        id: crypto.randomUUID(),
        path: destPath,
        name: path.basename(destPath),
        relation: target.item.relation,
        note: String(target.item.note || '').slice(0, 4000),
        status: Object.hasOwn(STATUSES, target.item.status) ? target.item.status : 'unspecified',
        versionLabel: String(target.item.versionLabel || '').slice(0, 80),
        contributor: String(target.item.contributor || '').slice(0, 120),
        size: stat.size,
        modified: stat.mtimeMs
      });
      return false;
    });
    const rebuiltFiles = [];
    for (const [index, item] of manifest.files.entries()) {
      const record = extracted.get(index);
      if (!record) throw new Error(`压缩包内缺少清单记录的文件：${item.name || item.archivePath}`);
      rebuiltFiles.push(record);
    }
    const project = validateProject({
      version: 1,
      title: String(manifest.title || '未命名交付包').slice(0, 120),
      description: String(manifest.description || '').slice(0, 6000),
      includeHistory: true,
      categories:manifest.categories, scene:manifest.scene, files: rebuiltFiles
    });
    return { project, extractDir };
  } catch (error) {
    await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}
module.exports = { RELATIONS, STATUSES, ALREADY_COMPRESSED_EXTS, shouldStoreEntry, deliveryProject, assignArchivePaths, bytes, escapeHtml, cleanName, validateProject, inspectPaths, inspectSmartPaths, inspectRelink, preflight, makeReadme, exportBundle, peekBundleManifest, importBundleZip };
