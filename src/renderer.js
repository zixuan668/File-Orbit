const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
  folder: '<path d="M3 7h6l2 2h10v10H3z"/><path d="M3 7V5h6l2 2h8v2"/>',
  data: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 4v16M4 15h16"/>',
  images: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 6-5 4 4 3-3 5 4"/>',
  references: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4zM12 5v15"/>',
  versions: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2"/>',
  main: '<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/>',
  upload: '<path d="M5 16v5h14v-5M12 3v13m-5-8 5-5 5 5"/>',
  undo: '<path d="M3 4v6h6M3 10c3-6 14-5 16 1s-3 10-9 9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"/>',
  compact: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M13 11h8M13 11v9"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  export: '<path d="M4 14v6h16v-6M12 16V3m-5 5 5-5 5 5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/>',
  filePlus: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 12v6M9 15h6"/>',
  folderPlus: '<path d="M3 7h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 12v6M9 15h6"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  external: '<path d="M14 3h7v7M10 14L21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.main}</svg>`;
const labels = { main: '主文件', data: '配套数据', images: '插图素材', references: '参考来源', versions: '历史版本' };
const hints = { main: '接收者从这个文件开始阅读', data: '例如：用于报告第 3 节的问卷统计', images: '例如：插入第 5 页，图 2 的原始截图', references: '例如：方案比较时参考的论文，请勿作为提交正文', versions: '例如：10 月 18 日版，仅用于查看修改过程' };
const quickNotes = {
  main: ['最终提交正文', '汇报核心文件', '从这里开始阅读'],
  data: ['支撑正文统计数据', '原始问卷/实验表', '图表生成源数据'],
  images: ['正文插入配图', '原始高清素材', '演示截图'],
  references: ['核心参考文献', '方案对比资料', '数据来源依据'],
  versions: ['修改前备份', '初稿留档对照', '历史修订版本']
};
const colors = { main: 'var(--accent)', data: '#647e90', images: '#648271', references: '#9b8352', versions: '#8d7ca7' };
let project = { version: 1, title: '未命名交付包', description: '', files: [] };
let onlyUnfilled = false, statusFilter = 'all';
let selected = null, filter = 'all', query = '', history = [], saving, toastTimer, busy = false, exportedPath = null;
let preferences = { windowMode: 'floating', descriptionMode: 'later' };
let pendingDescriptions = [];
let missingIds = new Set();
let changedDiskMap = new Map();
let templateQuickNotes = {};
let initialized;
const initialization = new Promise(resolve => { initialized = resolve; });
const formatSize = raw => {
  const n = Number.isFinite(Number(raw)) && Number(raw) >= 0 ? Number(raw) : 0;
  return n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
};
const fileExtLabel = raw => {
  const name = String(raw || '');
  const dot = name.lastIndexOf('.');
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1, dot + 6).toUpperCase() : 'FILE';
};
const deriveTitle = name => String(name || '').replace(/(?<=.)\.[^.]+$/, '').trim();
const missingNames = list => (list || []).map(item => typeof item === 'string' ? item : item.name);
async function call(channel, ...args) {
  const result = await window.orbit.invoke(channel, ...args);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}
function toast(message, error = false) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.classList.toggle('error', error);
  el.hidden = false;
  try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch {}
  toastTimer = setTimeout(() => {
    el.hidden = true;
    try { if (el.matches(':popover-open')) el.hidePopover(); } catch {}
  }, error ? 8500 : 4200);
}
function checkpoint() { history.push(JSON.stringify(project)); if (history.length > 50) history.shift(); $('#undo').disabled = false; }
function bindLazyCheckpoint(el, onInput) {
  let dirty = false;
  el.onfocus = () => { dirty = false; };
  el.onblur = () => { dirty = false; };
  el.oninput = event => {
    if (!dirty) { checkpoint(); dirty = true; }
    onInput(event);
  };
}
function setDraftState(text, failed = false) {
  const el = $('#draft-state');
  el.textContent = text;
  el.classList.toggle('failed', failed);
  el.classList.toggle('saving', text.includes('正在保存'));
  const mirror = $('#settings-draft');
  if (mirror) { mirror.textContent = text; mirror.classList.toggle('failed', failed); }
}
async function refreshMissing() {
  try {
    const check = await call('preflight', project);
    missingIds = new Set(check.missing.map(item => item.id));
  } catch { missingIds = new Set(); }
}
function persist() {
  clearTimeout(saving); exportedPath = null; $('#reveal').hidden = true;
  setDraftState('正在保存…');
  saving = setTimeout(async () => {
    try { await call('save-draft', project); setDraftState('草稿已自动保存'); }
    catch (error) { setDraftState('草稿保存失败', true); toast(error.message, true); }
  }, 250);
}
function commit(fn) { checkpoint(); fn(); render(); persist(); }
function updateCollectionStatus() {
  const remaining = project.files.filter(f => !f.note.trim()).length;
  $('#collection-status').textContent = `已收集 ${project.files.length} 个文件${remaining ? ` · ${remaining} 个待补说明` : ''}`;
  $('#open-workspace').textContent = remaining ? '进入工作区 · 补充说明' : '进入工作区';
}
function applyPreferences(next) {
  preferences = { ...preferences, ...next };
  for (const key of ['data','images','references','versions']) labels[key] = preferences.categoryLabels?.[key] || ({data:'配套数据',images:'插图素材',references:'参考来源',versions:'历史版本'})[key];
  document.querySelectorAll('#relation-filter option').forEach(option=>{if(labels[option.value])option.textContent=labels[option.value];});
  if(typeof applyPersonalization==='function') applyPersonalization();
  const floating = preferences.windowMode === 'floating';
  document.body.classList.toggle('is-floating', floating);
  document.body.classList.toggle('list-view', preferences.layout === 'list');
  if (typeof renderHandoff === 'function') renderHandoff();
  $('#compact').title = '收起为悬浮球';
  $('#compact').setAttribute('aria-label', $('#compact').title);
}
async function enterWorkspace(fileId) {
  try {
    if (document.body.classList.contains('settings-open')) {
      $('#settings-page').hidden = true;
      document.body.classList.remove('settings-open');
      $('#settings')?.removeAttribute('aria-current');
    }
    applyPreferences(await call('set-window-mode', 'workspace'));
    selected = fileId || project.files.find(f => !f.note.trim())?.id || project.files[0]?.id || null;
    filter = 'all'; query = ''; $('#search').value = '';
    render();
    $('#file-note')?.focus();
  } catch (error) { toast(error.message, true); }
}
function promptNextDescription() {
  if ($('#modal').open || busy) return;
  pendingDescriptions = pendingDescriptions.filter(id => project.files.some(f => f.id === id));
  if (!pendingDescriptions.length) return;
  const id = pendingDescriptions[0], file = project.files.find(f => f.id === id);
  selected = id;
  openModal('填写文件说明', `<div class="quick-note-file">${esc(file.name)}</div><label class="field">用途说明<textarea id="quick-note" rows="4" maxlength="4000" placeholder="填写用途">${esc(file.note)}</textarea></label>`, `<button class="secondary" id="note-later">稍后填写</button><button class="primary" id="note-save">${pendingDescriptions.length > 1 ? '保存并下一个' : '保存说明'}</button>`);
  $('#modal').classList.add('note-modal');
  let noteCheckpoint = false;
  $('#quick-note').oninput = event => {
    if (!noteCheckpoint) { checkpoint(); noteCheckpoint = true; }
    file.note = event.target.value; updateCollectionStatus(); renderList(); persist();
  };
  $('#note-later').onclick = () => $('#modal').close();
  $('#note-save').onclick = async () => {
    $('#note-save').disabled = true;
    clearTimeout(saving);
    try { await call('save-draft', project); setDraftState('草稿已自动保存'); $('#modal').close(); }
    catch (error) { $('#note-save').disabled = false; setDraftState('草稿保存失败', true); toast(error.message, true); }
  };
  $('#modal').addEventListener('close', () => {
    $('#modal').classList.remove('note-modal');
    pendingDescriptions.shift();
    render();
    setTimeout(promptNextDescription, 0);
  }, { once: true });
  $('#quick-note').focus();
}
function openModal(title, body, actions = '') {
  $('#modal-title').textContent = title; $('#modal-body').innerHTML = body; $('#modal-actions').innerHTML = actions;
  if (!$('#modal').open) $('#modal').showModal();
}
async function confirmReplace(title, message) {
  return new Promise(resolve => {
    openModal(title, `<p>${esc(message)}</p>`, '<button class="secondary" id="confirm-cancel">取消</button><button class="primary" id="confirm-ok">继续</button>');
    const dialog = $('#modal');
    let choice = false;
    dialog.addEventListener('close', () => resolve(choice), { once: true });
    $('#confirm-cancel').onclick = () => dialog.close();
    $('#confirm-ok').onclick = () => { choice = true; dialog.close(); };
  });
}
function point(radius, angle) { const rad = angle * Math.PI / 180; return [220 + radius * Math.cos(rad), 220 + radius * Math.sin(rad)]; }
function sectorPath(start, end) {
  const p = [point(204, start), point(204, end), point(105, end), point(105, start)];
  return `M${p[0]} A204 204 0 0 1 ${p[1]} L${p[2]} A105 105 0 0 0 ${p[3]} Z`;
}
function renderWheel() {
  const angles = [-90, 0, 90, 180];
  const sectors = (preferences.categoryOrder || ['data','images','references','versions']).map((key,index)=>({key,angle:angles[index]}));
  $('#wheel').innerHTML = sectors.map(({ key, angle }) => {
    const [x, y] = point(155, angle), count = project.files.filter(f => f.relation === key).length;
    return `<g><path class="sector ${key}" d="${sectorPath(angle - 44, angle + 44)}" data-relation="${key}" role="button" tabindex="0" aria-label="添加${labels[key]}，已有${count}个文件"/><g transform="translate(${x - 12},${y - 30})" class="sector-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg></g><text class="sector-label" x="${x}" y="${y + 18}">${labels[key]}</text>${count ? `<text class="sector-sub" x="${x}" y="${y + 41}">${count} 个</text>` : ''}</g>`;
  }).join('');
  const main = project.files.find(f => f.relation === 'main');
  $('#main-drop').classList.toggle('filled', !!main);
  $('#main-icon').innerHTML = icon(main ? 'main' : 'upload');
  $('#main-name').textContent = main?.name || '拖入主文件';
  $('#main-drop').title = main ? `${main.name}\n点击编辑说明，拖入文件可替换` : '点击选择主文件，也可以把文件拖到这里';
}
function renderList() {
  const files = project.files.filter(f => (filter === 'all' || f.relation === filter) && `${f.name} ${f.note} ${f.versionLabel || ''} ${f.contributor || ''}`.toLowerCase().includes(query.toLowerCase()) && (!onlyUnfilled || !f.note.trim()) && (statusFilter === 'all' || (f.relation === 'versions' ? 'history' : (f.status || 'unspecified')) === statusFilter));
  $('#list-title').innerHTML = `${filter === 'all' ? '全部材料' : esc(labels[filter])} <span>${files.length}</span>`;
  $('#file-list').innerHTML = files.length ? files.map(f => {
    const ext = fileExtLabel(f.name);
    const missing = missingIds.has(f.id);
    const changed = changedDiskMap.has(f.id);
    const statusKey = f.relation === 'versions' ? 'history' : (f.status || 'unspecified');
    const state = ({unspecified:'未标注',draft:'草稿',needsChanges:'待修改',final:'已定稿',history:project.includeHistory === false ? '历史版本 · 不交付' : '历史版本'})[statusKey];
    const metaParts = [f.versionLabel || '', changed ? '磁盘已更新' : ''].filter(Boolean).map(esc);
    const meta = `<span class="file-status-chip status-${statusKey}">${esc(state)}</span>${metaParts.length ? `<span>${metaParts.join(' · ')}</span>` : ''}`;
    return `<div class="file-row status-${statusKey} ${f.id === selected ? 'selected' : ''} ${missing ? 'missing' : ''}" data-id="${esc(f.id)}" role="group" aria-label="${esc(f.name)}，${esc(state)}"><button class="file-select" aria-pressed="${f.id === selected}" aria-label="编辑 ${esc(f.name)} 的说明"><span class="file-badge" aria-hidden="true">${esc(ext)}</span><span class="file-info"><span class="file-name" title="${esc(f.name)}">${esc(f.name)}${missing ? '<span class="missing-tag">找不到</span>' : ''}</span><span class="file-note ${f.note.trim() ? '' : 'unfilled'}">${esc(f.note.trim() || '待写说明')}</span><span class="file-meta">${meta}</span></span><span class="file-category">${esc(labels[f.relation])}</span></button><button class="file-open" data-open="${esc(f.id)}" aria-label="打开原文件 ${esc(f.name)}" title="打开原文件核对内容" ${missing ? 'disabled' : ''}>${icon('external')}</button><button class="file-remove" data-remove="${esc(f.id)}" aria-label="移除 ${esc(f.name)}" title="从项目移除，保留原文件">${icon('close')}</button></div>`;
  }).join('') : `<div class="empty-list">${query || onlyUnfilled || statusFilter !== 'all' ? '没有匹配的材料' : '暂无材料'}</div>`;
}
async function openSourceFile(fileId) {
  const file = project.files.find(f => f.id === fileId);
  if (!file) return;
  try { await call('open-file', file.path); }
  catch (error) { toast(error.message, true); await refreshMissing(); render(); }
}
function renderEditor() {
  const file = project.files.find(f => f.id === selected);
  if (!file) {
    $('#file-editor').innerHTML = '<div class="editor-empty">选择一份材料</div>';
    return;
  }
  const missing = missingIds.has(file.id);
  const phrases = [...new Set([...(quickNotes[file.relation] || []), ...(templateQuickNotes[file.relation] || [])])];
  const chips = phrases.map(text => `<button type="button" class="note-chip" data-chip="${esc(text)}">${esc(text)}</button>`).join('');
  $('#file-editor').innerHTML = `<div class="editor-head"><div class="editor-filename" title="${esc(file.path)}">${esc(file.name)}</div><button type="button" class="secondary" id="open-source-file" title="用系统默认程序打开原文件" ${missing ? 'disabled' : ''}>${icon('external')}打开</button></div>${missing ? '<p class="missing-hint">原文件已移动、改名或无法读取。重新定位后保留说明与关系。</p><button class="secondary wide" id="relink-file">重新定位文件</button>' : ''}${changedDiskMap.has(file.id) ? '<p class="changed-hint">已同步磁盘上的最新文件体积与修改时间。</p>' : ''}<label class="field">文件关系<select id="file-relation">${Object.entries(labels).map(([key, label]) => `<option value="${key}" ${file.relation === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="field">用途说明<textarea id="file-note" rows="2" data-auto-grow maxlength="4000" placeholder="填写用途">${esc(file.note)}</textarea></label><div class="note-chips" aria-label="快捷用途短语">${chips}</div>${file.relation === 'main' ? '<button class="secondary wide" id="replace-main">更换主文件</button>' : ''}`;
  $('#open-source-file').onclick = () => openSourceFile(file.id);
  autoGrowTextarea($('#file-note'));
  $('#file-relation').onchange = async event => {
    const next = event.target.value;
    if (next === 'main' && project.files.some(f => f.relation === 'main' && f.id !== file.id)) {
      if (!await confirmReplace('更换主文件', '当前主文件会归入历史版本，所选文件将成为新的阅读起点。')) { renderEditor(); return; }
    }
    commit(() => {
      if (next === 'main') project.files.forEach(f => { if (f.relation === 'main') f.relation = 'versions'; });
      file.relation = next;
    });
  };
  bindLazyCheckpoint($('#file-note'), event => { file.note = event.target.value; updateCollectionStatus(); renderList(); if (typeof renderHandoff === 'function') renderHandoff(); persist(); });
  document.querySelectorAll('.note-chip').forEach(btn => btn.onclick = () => {
    const phrase = btn.dataset.chip;
    const current = file.note.trim();
    const next = !current ? phrase : current.includes(phrase) ? current : `${current}；${phrase}`;
    if (next !== file.note) {
      checkpoint();
      file.note = next;
      $('#file-note').value = next;
      updateCollectionStatus(); renderList(); if (typeof renderHandoff === 'function') renderHandoff(); persist();
    }
    $('#file-note').focus();
  });
  if ($('#replace-main')) $('#replace-main').onclick = () => pickFiles('main');
  if ($('#relink-file')) $('#relink-file').onclick = () => relinkSelected();
  if (typeof renderFileMetadata === 'function') renderFileMetadata(file);
}
function render() {
  $('#total-count').textContent = project.files.length;
  $('#all-files').classList.toggle('active', filter === 'all');
  $('#relation-nav').innerHTML = Object.entries(labels).map(([key, label]) => `<button class="nav-item ${filter === key ? 'active' : ''}" data-filter="${key}" data-relation="${key}"><i class="relation-dot" style="--relation-color:${colors[key]}"></i>${label}<span>${project.files.filter(f => f.relation === key).length}</span></button>`).join('');
  if ($('#relation-filter')) $('#relation-filter').value = filter;
  if (document.activeElement !== $('#project-title')) $('#project-title').value = project.title;
  if (document.activeElement !== $('#floating-title')) $('#floating-title').value = project.title === '未命名交付包' ? '' : project.title;
  if (document.activeElement !== $('#project-description')) $('#project-description').value = project.description;
  autoGrowTextarea($('#project-description'));
  $('#undo').disabled = !history.length || busy;
  $('#export').disabled = busy || !project.files.some(f => f.relation === 'main');
  $('#preview').disabled = busy || !project.files.some(f => f.relation === 'main');
  $('#export-summary').textContent = `${project.files.length} 个文件 · ${formatSize(project.files.reduce((n, f) => n + f.size, 0))}`;
  updateCollectionStatus();
  renderWheel(); renderList(); renderEditor();
  if (typeof renderHandoff === 'function') renderHandoff();
}
function countRelations(files) {
  const counts = { main: 0, data: 0, images: 0, references: 0, versions: 0 };
  for (const file of files) if (counts[file.relation] !== undefined) counts[file.relation] += 1;
  return counts;
}
function mergeAccepted(fresh, relation) {
  commit(() => {
    if (relation === 'main') project.files.forEach(f => { if (f.relation === 'main') f.relation = 'versions'; });
    project.files.push(...fresh); selected = fresh[0].id;
    if (relation === 'main' && (!project.title.trim() || project.title === '未命名交付包')) {
      const stem = deriveTitle(fresh[0].name);
      if (stem) project.title = stem;
    }
    if (filter !== 'all' && filter !== relation) filter = 'all';
  });
}
async function ingestInspection(result, relation, { confirm = true, notify = true } = {}) {
  if (!result) return null;
  const duplicates = [], seen = new Set(project.files.map(existing => existing.path.toLowerCase()));
  const fresh = (result.accepted || []).filter(file => {
    const key = file.path.toLowerCase();
    if (seen.has(key)) { duplicates.push(file.name); return false; }
    seen.add(key);
    return true;
  });
  if (fresh.length && relation === 'main' && project.files.some(file => file.relation === 'main') && confirm) {
    if (!await confirmReplace('替换主文件', '原来的主文件会保留，并自动归入历史版本。')) return null;
  }
  if (project.files.length + fresh.length > 2000) {
    const message = '每个项目最多支持 2000 个文件，请拆分为多个交付包。';
    if (notify) { toast(message, true); return null; }
    throw new Error(message);
  }
  if (fresh.length) mergeAccepted(fresh, relation);
  const summary = { added: fresh.length, ids: fresh.map(file => file.id), duplicates, rejected: result.rejected || [] };
  if (notify) {
    const messages = [];
    if (summary.added) messages.push(`已添加 ${summary.added} 个${labels[relation]}`);
    if (duplicates.length) messages.push(`已跳过 ${duplicates.length} 个重复文件，可在列表中修改关系`);
    if (summary.rejected.length) messages.push(summary.rejected.map(file => `${file.name}：${file.reason}`).join('\n'));
    if (messages.length) toast(messages.join('\n'), !!summary.rejected.length);
  }
  return summary;
}
async function addInspected(result, relation) {
  const summary = await ingestInspection(result, relation);
  if (!summary?.added || preferences.descriptionMode !== 'each') return;
  if (summary.added <= 20) { pendingDescriptions.push(...summary.ids); promptNextDescription(); }
  else toast('批量加入较多文件，已改为稍后在工作区统一填写说明');
}
async function ingestSmartInspection(result) {
  if (!result) return null;
  const duplicates = [], seen = new Set(project.files.map(existing => existing.path.toLowerCase()));
  const fresh = (result.accepted || []).filter(file => {
    const key = file.path.toLowerCase();
    if (seen.has(key)) { duplicates.push(file.name); return false; }
    seen.add(key);
    return true;
  });
  if (project.files.length + fresh.length > 2000) {
    toast('每个项目最多支持 2000 个文件，请拆分为多个交付包。', true);
    return null;
  }
  const hasMain = project.files.some(f => f.relation === 'main');
  for (const file of fresh) {
    if (hasMain && file.relation === 'main') file.relation = 'references';
  }
  if (fresh.length) {
    commit(() => {
      project.files.push(...fresh);
      const addedMain = fresh.find(f => f.relation === 'main');
      selected = (addedMain || fresh[0]).id;
      if (addedMain && (!project.title.trim() || project.title === '未命名交付包')) {
        const stem = deriveTitle(addedMain.name);
        if (stem) project.title = stem;
      }
      filter = 'all';
    });
  }
  const counts = countRelations(fresh);
  const breakdown = Object.entries(counts).filter(([, n]) => n > 0).map(([k, n]) => `${labels[k]} ${n}`).join(' · ');
  const messages = [];
  if (fresh.length) messages.push(`智能分类导入 ${fresh.length} 份：${breakdown}（可随时调整或撤销）`);
  if (duplicates.length) messages.push(`已跳过 ${duplicates.length} 个重复文件`);
  if (result.rejected?.length) messages.push(result.rejected.map(file => `${file.name}：${file.reason}`).join('\n'));
  if (messages.length) toast(messages.join('\n'), !!result.rejected?.length);
  if (fresh.length && preferences.descriptionMode === 'each') {
    if (fresh.length <= 20) { pendingDescriptions.push(...fresh.map(f => f.id)); promptNextDescription(); }
    else toast('批量加入较多文件，已改为稍后在工作区统一填写说明');
  }
  return { added: fresh.length };
}
async function pickSmart() {
  if (busy) return;
  try { await ingestSmartInspection(await call('pick-smart', project.files.some(f => f.relation === 'main'))); }
  catch (error) { toast(error.message, true); }
}
async function assignFromPicker({ paths, relation } = {}) {
  if (!Array.isArray(paths) || !paths.length) throw new Error('没有可放入的文件。');
  if (!Object.hasOwn(labels, relation)) throw new Error('请选择放入的位置。');
  const summary = await ingestInspection(await call('inspect-files', paths, relation), relation, { confirm: false, notify: false });
  if (!summary) throw new Error('没有可放入的文件。');
  return { added: summary.added, duplicates: summary.duplicates, rejected: summary.rejected, counts: countRelations(project.files), total: project.files.length };
}
async function pickFiles(relation) {
  if (busy) return;
  try { await addInspected(await call('pick-files', relation), relation); }
  catch (error) { toast(error.message, true); }
}
async function pickFolder(relation) {
  if (busy || relation === 'main') return;
  try { await addInspected(await call('pick-folder', relation), relation); }
  catch (error) { toast(error.message, true); }
}
async function relinkSelected() {
  if (busy || !selected) return;
  const file = project.files.find(f => f.id === selected);
  if (!file) return;
  try {
    const next = await call('relink-file');
    if (!next) return;
    if (project.files.some(f => f.id !== file.id && f.path.toLowerCase() === next.path.toLowerCase())) {
      toast('该文件已在项目中，请选择其他文件或先移除重复项', true);
      return;
    }
    commit(() => {
      file.path = next.path;
      file.name = next.name;
      file.size = next.size;
      file.modified = next.modified;
    });
    missingIds.delete(file.id);
    changedDiskMap.delete(file.id);
    await refreshMissing();
    render();
    toast(`已重新定位：${next.name}`);
  } catch (error) { toast(error.message, true); }
}
function chooseRelation(title, message, includeMain = false, includeSmart = false) {
  const entries = Object.entries(labels).filter(([k]) => includeMain || k !== 'main');
  const smartBtn = includeSmart ? '<button class="primary" data-add="smart">一键智能分类</button>' : '';
  openModal(title, `<p>${esc(message)}</p>`, smartBtn + entries.map(([k, v]) => `<button class="secondary" data-add="${k}">${v}</button>`).join(''));
}
async function chooseTarget(relation) {
  if (relation === 'main') {
    const main = project.files.find(f => f.relation === 'main');
    if (main && preferences.windowMode === 'floating') {
      if (preferences.descriptionMode === 'each') { pendingDescriptions.push(main.id); promptNextDescription(); }
      else enterWorkspace(main.id);
    } else if (main) { selected = main.id; renderList(); renderEditor(); }
    else pickFiles('main');
    return;
  }
  pickFiles(relation);
}
$('#main-drop').onclick = () => chooseTarget('main');
$('#wheel').onclick = event => { const relation = event.target.closest('[data-relation]')?.dataset.relation; if (relation) chooseTarget(relation); };
$('#wheel').onkeydown = event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); const relation = event.target.dataset.relation; if (relation) chooseTarget(relation); } };
let pendingDroppedPaths = null;
function clearDrag() { document.body.classList.remove('is-dragging'); document.querySelectorAll('.drag-over').forEach(e => e.classList.remove('drag-over')); }
function findDropTarget(node) {
  const direct = node?.closest?.('[data-relation]');
  if (direct) return { element: direct, relation: direct.dataset.relation };
  if (document.body.classList.contains('list-view') && !document.body.classList.contains('is-floating')) {
    const listArea = node?.closest?.('.files-section, .main');
    if (listArea) return { element: $('.files-section'), relation: filter !== 'all' ? filter : null };
  }
  return null;
}
document.addEventListener('dragover', event => {
  event.preventDefault(); clearDrag();
  const target = findDropTarget(event.target);
  if (target && !busy) { document.body.classList.add('is-dragging'); target.element.classList.add('drag-over'); event.dataTransfer.dropEffect = 'copy'; }
  else event.dataTransfer.dropEffect = 'none';
});
document.addEventListener('dragleave', event => { if (!event.relatedTarget) clearDrag(); });
document.addEventListener('drop', async event => {
  event.preventDefault(); clearDrag();
  if (busy) return;
  const target = findDropTarget(event.target);
  if (!target) { toast(document.body.classList.contains('list-view') ? '请把文件拖到主文件卡片、材料列表或左侧分类' : '请把文件拖到圆心或对应的关系扇区'); return; }
  try {
    const paths = window.orbit.pathsForFiles(Array.from(event.dataTransfer.files));
    if (!paths.length) { toast('请从文件资源管理器拖入本地文件或文件夹', true); return; }
    let relation = target.relation;
    if (!relation) {
      if (!project.files.some(f => f.relation === 'main') && paths.length === 1) relation = 'main';
      else {
        pendingDroppedPaths = paths;
        chooseRelation('拖入的材料归入哪种关系？', '可以直接一键智能分类，或手动归入指定关系。', paths.length === 1, paths.length > 1);
        return;
      }
    }
    await addInspected(await call('inspect-files', paths, relation), relation);
  } catch (error) { toast(error.message, true); }
});
$('#file-list').onclick = event => {
  if (busy) return;
  const openBtn = event.target.closest('[data-open]');
  if (openBtn) { openSourceFile(openBtn.dataset.open); return; }
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    commit(() => { project.files = project.files.filter(f => f.id !== remove.dataset.remove); if (selected === remove.dataset.remove) selected = null; });
    missingIds.delete(remove.dataset.remove);
    changedDiskMap.delete(remove.dataset.remove);
    toast('已从项目移除，原文件仍保留 · 可撤销');
    return;
  }
  const row = event.target.closest('[data-id]'); if (row) { selected = row.dataset.id; renderList(); renderEditor(); $('#file-editor').scrollIntoView({ block: 'nearest' }); }
};
$('#file-list').onkeydown = event => { if (event.target.classList.contains('file-select') && ['Enter', ' '].includes(event.key)) { event.preventDefault(); selected = event.target.closest('[data-id]').dataset.id; renderList(); renderEditor(); $('#file-note')?.focus(); } };
$('#relation-nav').onclick = event => { const key = event.target.closest('[data-filter]')?.dataset.filter; if (key) { filter = key; render(); } };
$('#relation-filter').onchange = event => { filter = event.target.value; render(); };
$('#all-files').onclick = () => { filter = 'all'; render(); };
$('#search').oninput = event => { query = event.target.value; renderList(); };
let pendingPickMode = 'files';
$('#add-file').onclick = () => {
  if (!project.files.some(f => f.relation === 'main')) { pickFiles('main'); return; }
  if (filter !== 'all') { pickFiles(filter); return; }
  pendingPickMode = 'files';
  chooseRelation('添加哪种关联材料？', '选择它与主文件的关系。也可把文件夹直接拖到对应扇区。');
};
$('#add-folder').onclick = () => {
  if (!project.files.some(f => f.relation === 'main')) { toast('请先添加主文件，再导入关联文件夹', true); return; }
  if (filter !== 'all' && filter !== 'main') { pickFolder(filter); return; }
  pendingPickMode = 'folder';
  chooseRelation('文件夹归入哪种关系？', '将展开文件夹内的文件并加入对应分类（隐藏文件会跳过）。');
};
$('#modal-actions').onclick = async event => {
  const relation = event.target.closest('[data-add]')?.dataset.add;
  if (!relation) return;
  const dropped = pendingDroppedPaths;
  const mode = pendingPickMode;
  pendingDroppedPaths = null;
  pendingPickMode = 'files';
  $('#modal').close();
  if (dropped) {
    try {
      if (relation === 'smart') await ingestSmartInspection(await call('inspect-smart', dropped, project.files.some(f => f.relation === 'main')));
      else await addInspected(await call('inspect-files', dropped, relation), relation);
    } catch (error) { toast(error.message, true); }
    return;
  }
  if (mode === 'folder') pickFolder(relation);
  else pickFiles(relation);
};
$('#modal').addEventListener('close', () => { pendingDroppedPaths = null; pendingPickMode = 'files'; });
for (const [id, key] of [['project-title', 'title'], ['project-description', 'description']]) {
  bindLazyCheckpoint($(`#${id}`), event => {
    project[key] = event.target.value;
    if (typeof renderHandoff === 'function') renderHandoff();
    if (key === 'title' && document.activeElement !== $('#floating-title')) $('#floating-title').value = project.title === '未命名交付包' ? '' : project.title;
    persist();
  });
}
bindLazyCheckpoint($('#floating-title'), event => {
  const value = event.target.value.trim();
  project.title = value || '未命名交付包';
  if (document.activeElement !== $('#project-title')) $('#project-title').value = project.title;
  persist();
});
$('#undo').innerHTML = icon('undo') + '撤销';
$('#undo').onclick = async () => {
  if (!history.length || busy) return;
  project = JSON.parse(history.pop());
  changedDiskMap.clear();
  pendingDescriptions = pendingDescriptions.filter(id => project.files.some(f => f.id === id));
  if (selected && !project.files.some(f => f.id === selected)) selected = project.files.find(f => f.relation === 'main')?.id || project.files[0]?.id || null;
  await refreshMissing();
  render();
  persist();
  toast('已撤销上一步');
};
const sceneTemplates = {
  course: {
    name: '课程作业 / 论文提交', title: '课程作业提交',
    description: '提交说明：\n1. 主文件为最终提交版本。\n2. 配套数据与图片用于核对正文内容。\n3. 历史版本仅供对照，请勿作为提交版。',
    notes: { main: ['课程最终提交版', '论文最终正文'], data: ['正文图表原始数据', '课程实验记录'], references: ['论文引用文献', '课程要求与评分标准'] }
  },
  design: {
    name: '设计稿与切图交付', title: '设计稿与切图交付',
    description: '交付说明：\n1. 主文件为可继续编辑的源稿。\n2. 插图素材中包含导出切图与预览图。\n3. 字体、参考来源及使用限制见对应说明。',
    notes: { main: ['可编辑设计源稿', '最终设计稿'], images: ['按正文尺寸导出', '原始高清切图'], references: ['字体与授权说明', '设计规范来源'] }
  },
  experiment: {
    name: '实验报告与数据集', title: '实验报告与数据集',
    description: '复现说明：\n1. 先阅读实验报告中的环境与步骤。\n2. 原始数据、清洗数据和脚本按用途分别查看。\n3. 如结果无法复现，请记录软件版本和运行参数。',
    notes: { main: ['实验最终报告', '复现步骤从这里开始'], data: ['未经处理的原始数据', '清洗后的分析数据', '结果复现脚本'], references: ['实验方法与规范', '仪器或环境说明'] }
  }
};
function hasWorkspaceContent() {
  return project.files.length > 0 || !!project.description.trim() || (!!project.title.trim() && project.title !== '未命名交付包');
}
function clearWorkspaceTransientState() {
  changedDiskMap.clear();
  templateQuickNotes = {};
  missingIds = new Set();
  pendingDescriptions = [];
  onlyUnfilled = false; statusFilter = 'all'; selected = null; filter = 'all'; query = ''; $('#search').value = '';
}
async function createNewProject(templateKey = null) {
  if (busy) return;
  const template = templateKey && Object.hasOwn(sceneTemplates, templateKey) ? sceneTemplates[templateKey] : null;
  if (hasWorkspaceContent() && !await confirmReplace(template ? '从模板新建' : '新建交付包', '当前工作区将清空。需要以后继续编辑的话，请先取消并保存项目。')) return;
  clearWorkspaceTransientState();
  templateQuickNotes = template?.notes || {};
  commit(() => {
    project = { version: 1, title: template?.title || '未命名交付包', description: template?.description || '', includeHistory: preferences.defaultIncludeHistory !== false, files: [] };
  });
  if (template) toast(`已按“${template.name}”建立说明框架，添加文件后可用模板快捷短语`);
}
function closeTopbarMenu() {
  const menu = $('#topbar-menu');
  if (menu.dataset.anchor) $(`#${menu.dataset.anchor}`)?.setAttribute('aria-expanded', 'false');
  menu.hidden = true;
  menu.dataset.anchor = '';
}
function toggleTopbarMenu(anchor, html) {
  const menu = $('#topbar-menu');
  if (!menu.hidden && menu.dataset.anchor === anchor.id) { closeTopbarMenu(); return; }
  closeTopbarMenu();
  menu.innerHTML = html;
  menu.hidden = false;
  menu.dataset.anchor = anchor.id;
  anchor.setAttribute('aria-expanded', 'true');
  const rect = anchor.getBoundingClientRect();
  menu.style.top = `${Math.min(window.innerHeight - menu.offsetHeight - 8, rect.bottom + 6)}px`;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, rect.right - menu.offsetWidth))}px`;
}
$('#new-menu-btn').onclick = () => {
  const items = Object.entries(sceneTemplates).map(([key, item]) => `<button type="button" class="menu-item" role="menuitem" data-template="${key}"><span>${esc(item.name)}</span><small>预填交付说明与快捷短语</small></button>`).join('');
  toggleTopbarMenu($('#new-menu-btn'), `<div class="menu-caption">选择场景模板</div>${items}`);
};
$('#open-menu-btn').onclick = () => {
  const recent = Array.isArray(preferences.recentProjects) ? preferences.recentProjects : [];
  const recentHtml = recent.length ? recent.map((item, index) => `<button type="button" class="menu-item recent-item" role="menuitem" data-recent="${index}" title="${esc(item.path)}"><span>${esc(item.title || '未命名项目')}</span><small>${esc(item.path)}</small></button>`).join('') : '<div class="menu-empty">保存或打开项目后会显示在这里</div>';
  toggleTopbarMenu($('#open-menu-btn'), `<button type="button" class="menu-item menu-action" role="menuitem" data-action="import"><span>导入 ZIP 交付包</span><small>解压恢复材料，继续修订后再次交付</small></button><div class="menu-caption">最近项目</div>${recentHtml}<div class="menu-separator"></div><button type="button" class="menu-item menu-action" role="menuitem" data-action="clear-recent" ${recent.length ? '' : 'disabled'}><span>清空最近记录</span></button>`);
};
$('#new-project').onclick = () => createNewProject();
$('#topbar-menu').onclick = async event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const template = button.dataset.template;
  const recentIndex = button.dataset.recent;
  const action = button.dataset.action;
  closeTopbarMenu();
  if (template) { await createNewProject(template); return; }
  if (recentIndex !== undefined) {
    const item = preferences.recentProjects?.[Number(recentIndex)];
    if (item?.path) await openProjectChannel('open-recent-project', item.path);
    return;
  }
  if (action === 'import') await openProjectChannel('import-bundle');
  if (action === 'clear-recent') {
    try { applyPreferences(await call('clear-recent-projects')); toast('最近项目记录已清空，项目文件未删除'); }
    catch (error) { toast(error.message, true); }
  }
};
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#topbar-menu, #new-menu-btn, #open-menu-btn')) closeTopbarMenu();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeTopbarMenu(); });
$('#save-project').onclick = async () => { try { const filename = await call('save-project', project); if (filename) toast('项目已保存。原文件需要保留在当前位置，交付请使用导出 ZIP。'); } catch (error) { toast(error.message, true); } };
function applyOpenedProject(result) {
  const missing = result.check?.missing || [];
  clearWorkspaceTransientState();
  missingIds = new Set(missing.map(item => item.id));
  commit(() => {
    project = result.project;
    selected = project.files.find(f => f.relation === 'main')?.id || project.files[0]?.id || null;
  });
  const names = missingNames(missing);
  if (result.importedFromZip) toast(`ZIP 已恢复到：${result.extractDir}\n已生成可继续编辑的项目，并加入最近记录`);
  else toast(names.length ? `项目已打开，但找不到 ${names.length} 个原文件：${names.join('、')}。可在编辑区重新定位。` : '项目已打开', !!names.length);
}
async function openProjectChannel(channel, ...args) {
  if (busy) return;
  if (hasWorkspaceContent() && !await confirmReplace('打开其他项目', '打开后会替换当前工作区。当前内容仍可通过撤销恢复。')) return;
  try {
    const result = await call(channel, ...args);
    if (result) applyOpenedProject(result);
  } catch (error) { toast(error.message, true); }
}
$('#open-project').onclick = () => openProjectChannel('open-project');
$('#preview').innerHTML = icon('eye') + '预览说明页';
$('#preview').onclick = async () => {
  try {
    const html = await call('preview', project);
    openModal('接收者说明页预览', '<iframe title="接收者离线说明页" sandbox="allow-same-origin"></iframe>');
    const frame = $('#modal-body iframe');
    frame.onload = () => {
      try {
        frame.contentDocument.addEventListener('click', event => {
          const link = event.target.closest('a[href]');
          if (!link) return;
          const href = link.getAttribute('href') || '';
          event.preventDefault();
          if (href.startsWith('#')) {
            const target = frame.contentDocument.getElementById(href.slice(1));
            if (target) {
              if (target.tagName === 'DETAILS') target.open = true;
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
          }
          const fileId = link.dataset.previewId;
          if (fileId) openSourceFile(fileId);
        });
      } catch {}
    };
    frame.srcdoc = html;
  } catch (error) { toast(error.message, true); }
};
$('#export').innerHTML = icon('export') + '导出文件包';
$('#smart-import').innerHTML = icon('sparkle') + '智能分类';
$('#smart-import').onclick = () => pickSmart();
$('#add-file').innerHTML = icon('filePlus') + '添加文件';
$('#add-folder').innerHTML = icon('folderPlus') + '添加文件夹';
$('#check-handoff').innerHTML = icon('check') + '交付检查';
$('#copy-summary').innerHTML = icon('copy') + '复制交接摘要';
$('#export').onclick = () => runHandoffExport();
$('#reveal').onclick = async () => { try { if (exportedPath) await call('reveal-export', exportedPath); } catch (error) { toast(error.message, true); } };
window.orbit.onProgress(progress => { $('#progress i').style.width = `${progress.percent}%`; $('#progress span').textContent = progress.message; });
$('#compact').innerHTML = icon('compact');
$('#compact').onclick = () => call('background').catch(error => toast(error.message, true));
$('#open-workspace').onclick = () => enterWorkspace();
async function openSettings() { await openSettingsPage(); }
$('#settings').innerHTML = icon('settings');
$('#settings').onclick = () => openSettings().catch(error => toast(error.message, true));
window.orbit.onPreferences(applyPreferences);
window.orbit.onFilesWatch(async data => {
  await initialization;
  if (busy || !data || typeof data !== 'object') return;
  const byId = new Map(project.files.map(file => [file.id, file]));
  const previousMissing = missingIds;
  const nextMissing = new Set((Array.isArray(data.missing) ? data.missing : []).filter(id => byId.has(id)));
  const missingChanged = nextMissing.size !== previousMissing.size || [...nextMissing].some(id => !previousMissing.has(id));
  const newlyMissing = [...nextMissing].filter(id => !previousMissing.has(id)).length;
  const recovered = [...previousMissing].filter(id => !nextMissing.has(id) && byId.has(id)).length;
  const newlyChanged = [];
  let statsChanged = false;
  for (const item of Array.isArray(data.changed) ? data.changed : []) {
    const file = byId.get(item?.id);
    if (!file || nextMissing.has(file.id)) continue;
    const size = Number(item.size), modified = Number(item.modified);
    if (!Number.isFinite(size) || size < 0 || !Number.isFinite(modified) || modified < 0) continue;
    const signature = `${size}:${modified}`;
    if (changedDiskMap.get(file.id) !== signature) newlyChanged.push(file.name);
    changedDiskMap.set(file.id, signature);
    if (file.size !== size || file.modified !== modified) {
      file.size = size; file.modified = modified; statsChanged = true;
    }
  }
  for (const id of nextMissing) changedDiskMap.delete(id);
  missingIds = nextMissing;
  if (!missingChanged && !newlyChanged.length && !statsChanged) return;
  renderList();
  if (typeof renderHandoff === 'function') renderHandoff();
  if (!$('#file-editor').contains(document.activeElement)) renderEditor();
  if (statsChanged) persist();
  if (newlyMissing) toast(`有 ${newlyMissing} 个原文件被移动、改名或删除，请在编辑区重新定位`, true);
  else if (newlyChanged.length) toast(`已同步 ${newlyChanged.length} 个原文件的最新体积与修改时间`);
  else if (recovered) toast('原文件已恢复可读取');
});
window.orbit.onOpenWorkspace(() => enterWorkspace());
$('#help').innerHTML = icon('help');
$('.workspace-icon').innerHTML = icon('folder'); $('#search-icon').innerHTML = icon('search');
const GUIDE_STEPS = [
  { id: 'overview', kicker:'第 1 步 · 这是做什么的', title:'把「交作业」变成一件有清单的事', lead:'File Orbit 不是网盘，也不是压缩工具的替代品。它解决的是：你交出去的东西，对方能不能不看聊天记录就弄明白。', body:()=>`
    <div class="guide-example"><span class="guide-example-label">一个典型场景</span><p>你要交一份课程设计：报告是主文件，但还涉及数据表、界面截图、参考文献和两个历史版本。直接微信发一堆文件，对方很难知道哪个是最终版、数据对应哪张表。</p><p>用 File Orbit 整理后，对方拿到一个 ZIP：主文件在根目录，材料按四类分文件夹，每个文件旁边都有你写的说明和状态，另附一页完整清单。</p></div>
    <div class="guide-flow"><span>放入文件</span><i>→</i><span>写清说明</span><i>→</i><span>标好状态</span><i>→</i><span>导出交付</span></div>
    <p class="guide-note">整个过程不需要注册或上传服务器，文件只在你自己的电脑上读取，ZIP 也在本机生成。</p>` },
  { id: 'map', kicker:'第 2 步 · 先认识界面', title:'六个入口，之后每一步都会用到', lead:'引导是盖在软件上方的一层说明。关掉它之后，下面这些按钮就在你眼前，不知道在哪时回到这一步对照即可。', body:()=>`
    <div class="guide-map">
      <div><kbd>中央圆盘</kbd><p>中心放主文件，四个扇区放材料。点击打开选择框，也可以把文件直接拖进去。</p></div>
      <div><kbd>左侧分类栏</kbd><p>按主文件、配套数据等分类查看；点「全部材料」回到完整清单，右侧数字是每类的文件数。</p></div>
      <div><kbd>中间列表</kbd><p>点任意一个文件即可编辑。上方有搜索、智能分类、添加文件、集中写说明，以及状态和分类筛选。</p></div>
      <div><kbd>右侧 交付信息</kbd><p>填写文件包名称和「给接收者的话」，选中文件后在这里写说明、改状态；下方是交付检查与导出文件包。</p></div>
      <div><kbd>顶部 保存项目</kbd><p>保存为 .orbit 文件，下次通过「打开项目」继续整理，快捷键 Ctrl+S。</p></div>
      <div><kbd>右上角图标</kbd><p>依次是设置、收起为悬浮球、使用帮助（问号）、最大化和关闭。点问号可随时重看这份引导。</p></div>
    </div>` },
  { id: 'main', kicker:'第 3 步 · 先放主文件', title:'主文件只有一份：对方首先要打开的那个', lead:'主文件是这次交付的成果本体，放在圆盘中心。ZIP 里它位于最外层，打开压缩包第一眼就能看到。', body:()=>`
    <div class="guide-how"><span class="guide-how-label">怎么做</span><ol><li>点击圆盘中心的「拖入主文件」区域，会打开系统文件选择框。</li><li>选中文件即可。也可以从资源管理器把文件直接拖到圆盘中心。</li><li>选好后主文件出现在列表里，点它就能在右侧写说明、改状态。</li></ol></div>
    <div class="guide-example"><span class="guide-example-label">举个例子</span><p>这次交课程设计，主文件就选 <b>课程设计报告.docx</b>。如果之后改了报告，重新放入新版本即可，旧版本会自动进入「历史版本」分区，不会被删掉。</p></div>
    <p class="guide-note">只支持一份主文件。多份并列的成果，可以把其中一份作为主文件，其余放到合适的材料分区并写明关系。</p>`, action:{ id:'pick-main', label:'现在就选择主文件' } },
  { id: 'relations', kicker:'第 4 步 · 再放配套材料', title:'四个分区，按「它起什么作用」来放', lead:'不用纠结文件格式，按用途归类即可。拿不准就放最接近的一类，说明里写清楚，对方一样能看懂。', body:()=>`
    <div class="guide-grid"><article><h4>配套数据</h4><p>支撑结论的原始材料</p><span>例如：统计表.csv、调研问卷结果.xlsx、实验记录.json</span></article><article><h4>插图素材</h4><p>报告里用到的图</p><span>例如：系统架构图.png、界面截图、流程图.svg</span></article><article><h4>参考来源</h4><p>引用与依据</p><span>例如：参考文献.pdf、需求文档、引用的规范链接说明</span></article><article><h4>历史版本</h4><p>需要保留的过程稿</p><span>例如：报告_v1.docx、上一版方案。通常不必放进最终 ZIP</span></article></div>
    <div class="guide-how"><span class="guide-how-label">怎么做</span><ol><li>点击圆盘对应扇区，在弹出的选择框里选一个或多个文件。</li><li>或点列表上方的「添加文件」；文件较多时可用「智能分类」，按类型和文件名自动分到四类，再手动调整。</li><li>资源管理器里选中文件后，按 Ctrl+1 也能直接弹出放入窗口。</li></ol></div>
    <p class="guide-note">分区名称和位置都可以在「设置 → 圆盘分类」里改，例如把「配套数据」改成「实验数据」，四个分区会同步更新。</p>` },
  { id: 'descriptions', kicker:'第 5 步 · 写说明', title:'说明要回答：这是什么、和主文件什么关系', lead:'这是 File Orbit 最核心的一步。没有说明的材料，对方只能猜；写清楚的材料，对方才知道该不该打开、怎么看。', body:()=>`
    <div class="guide-example"><span class="guide-example-label">可以直接参考的写法</span><p>文件：统计表.csv<br>说明：「第三章 3.2 节图表的原始数据，共 214 条样本，已去除无效问卷。可用 Excel 打开，第一行为字段名。」</p><p>文件：系统架构图.png<br>说明：「对应报告图 4-1，展示前后端交互。最新版本，以这一张为准。」</p></div>
    <div class="guide-how"><span class="guide-how-label">怎么做</span><ol><li>在中间列表点击一个文件，右侧「交付信息」下方会出现它的编辑区。</li><li>「用途说明」写这个文件本身；「给接收者的话」在右侧交付信息面板顶部，写给整个交付。</li><li>材料多时，点列表上方的「集中写说明」逐个补齐；勾选「只看待补说明」可以只看还没写的。</li></ol></div>
    <p class="guide-note">输入框会随内容自动变高，写长说明不用在两条高的小框里滚动。</p>` },
  { id: 'status', kicker:'第 6 步 · 标状态', title:'状态告诉对方：这份东西能不能直接用', lead:'状态不是给自己看的标记，而是给接收者的判断依据。导出前建议把要交付的文件都确认到「已定稿」。', body:()=>`
    <div class="guide-status-table"><div><span class="status-chip">未标注</span><p>刚放进来还没处理，导出前最好逐一确认</p></div><div><span class="status-chip status-draft">草稿</span><p>还在写，内容不完整，不建议作为最终成果交付</p></div><div><span class="status-chip status-needsChanges">待修改</span><p>已有人看过，但还有需要调整的地方</p></div><div><span class="status-chip status-final">已定稿</span><p>这次交付要用的版本。主文件未标为已定稿时，交付检查会提醒你</p></div></div>
    <p class="guide-note">「历史版本」不是状态，而是独立分区：被替换的旧主文件会自动归到这里；是否随本次交付打包，由「设置 → 收集与交付 → 当前项目包含历史版本」控制。</p>
    <div class="guide-how"><span class="guide-how-label">怎么做</span><ol><li>点选文件，在右侧编辑区的「文件状态」一行点选即可。</li><li>文件多时用列表上方的「状态」下拉筛选，先把「待修改」和「未标注」逐个处理掉。</li><li>「只看待补说明」和状态筛选可以一起用，快速找出还没整理完的文件。</li></ol></div>` },
  { id: 'floating', kicker:'第 7 步 · 悬浮球与窗口', title:'三种窗口形态，按你当下的工作切换', lead:'整理文件时用工作区，临时放文件时用悬浮球，需要看清分区时展开悬浮圆盘。它们操作的是同一份项目。', body:()=>`
    <div class="guide-flow"><span>拖文件到球上放入</span><i>→</i><span>点击展开圆盘</span><i>→</i><span>选择分区</span></div>
    <div class="guide-grid"><article><h4>桌面悬浮球</h4><p>最小的常驻入口</p><span>拖动文件到球上即可放入；点击展开圆盘，右键可打开详细工作区、放入选中文件或退出软件。</span></article><article><h4>悬浮圆盘</h4><p>点击球后展开</p><span>显示完整四分区，可拖拽或点击放入，也能自定义它的打开位置。</span></article></div>
    <div class="guide-how"><span class="guide-how-label">建议你设置一次</span><ol><li>打开「设置 → 悬浮工具」。</li><li>「启动时打开」可选：桌面悬浮球 / 悬浮圆盘 / 工作区。首次使用推荐工作区，熟悉后再改成悬浮球。</li><li>置顶开关决定悬浮球是否始终显示在其它窗口之上。</li></ol></div>`, action:{ id:'startup', label:'现在去设置启动方式' } },
  { id: 'export', kicker:'第 8 步 · 检查并导出', title:'导出前先看检查结果，别带着空说明交付', lead:'左侧「交付」里集成了完整性检查和导出。检查不会阻止你导出，但会把问题列清楚，由你决定是否处理。', body:()=>`
    <div class="guide-how"><span class="guide-how-label">怎么做</span><ol><li>点右侧「交付检查」，系统会列出缺少主文件、说明为空、原文件无法读取等问题。</li><li>检查不会强行拦住你：可以返回逐项处理，也可以确认后保留空说明继续。</li><li>点「导出文件包」选择保存位置，得到可直接发送的 ZIP；「预览说明页」可以先看看对方收到的清单长什么样。</li></ol></div>
    <div class="guide-example"><span class="guide-example-label">ZIP 里有什么</span><p>根目录是主文件；材料按四个分类文件夹存放；另有「先看这里.html」和 README.txt，包含文件清单、每份材料的说明与状态。对方完整解压后双击 HTML 即可查看，不需要安装任何软件。</p></div>
    <p class="guide-note">只读链接是另一种临时分享方式：同一局域网内打开快照，只读、不能修改你的项目，关闭软件后链接即失效；跨网络或长期交付请用 ZIP。</p>`, action:{ id:'handoff', label:'打开交付检查看看' } },
  { id: 'save', kicker:'第 9 步 · 保存与下次继续', title:'项目自动保存草稿，也可以存成 .orbit 带走', lead:'你不需要担心中途关掉软件。工作区会自动保存草稿，下次打开会恢复；要换电脑或备份时，再显式保存项目文件。', body:()=>`
    <div class="guide-grid"><article><h4>自动草稿</h4><p>无需手动操作</p><span>放入文件、改说明、改状态都会记录。正常关闭软件后再次打开，会恢复上次的项目。</span></article><article><h4>保存项目（Ctrl+S）</h4><p>生成 .orbit 文件</p><span>它记录文件位置、分区、说明和状态，不包含文件本体。换电脑时建议直接导出 ZIP。</span></article></div>
    <div class="guide-how"><span class="guide-how-label">下次怎么继续</span><ol><li>打开软件，草稿会自动恢复；也可以点顶部「打开项目」载入 .orbit 文件。</li><li>如果原文件被移动或改名，点它后选「重新定位文件」即可，说明和状态不会丢。</li><li>「打开项目」旁的下拉箭头里有最近项目，可以快速回到之前的整理。</li></ol></div>` },
  { id: 'shortcuts', kicker:'第 10 步 · 快捷键与常见问题', title:'快捷键可以改，遇到问题先看这里', lead:'以下都是默认值，和系统或其它软件冲突时，到「设置 → 快捷键」点击按键框，按下新组合即可保存。', body:()=>`
    <div class="guide-keys"><div class="guide-key-row"><kbd>Ctrl+1</kbd><span>放入资源管理器选中的文件</span></div><div class="guide-key-row"><kbd>Ctrl+Alt+O</kbd><span>展开 / 收起悬浮圆盘</span></div><div class="guide-key-row"><kbd>Ctrl+S</kbd><span>保存项目</span></div><div class="guide-key-row"><kbd>Ctrl+Z</kbd><span>撤销最近一次整理操作</span></div><div class="guide-key-row"><kbd>← / →</kbd><span>在这份引导里切换步骤</span></div></div>
    <div class="guide-faq"><details open><summary>文件会被上传到云端吗？</summary><p>不会。File Orbit 只在你本机读取和整理，ZIP 也在本机生成。只有你自己把 ZIP 发给别人，对方才会收到。</p></details><details><summary>整理后原文件会被移动或删除吗？</summary><p>不会。放入只是记录文件的位置，原文件仍在原处。只有你手动移除某一项，它才会离开清单，原文件同样不受影响。</p></details><details><summary>历史版本要不要一起交？</summary><p>一般不用。在「设置 → 收集与交付」里取消勾选「当前项目包含历史版本」，ZIP 会更干净；需要展示修改过程时再打开。</p></details><details><summary>从哪里重新打开这份引导？</summary><p>点主界面右上角的问号按钮即可，不影响当前项目。引导内容更新后，升级版本也会自动重新展示一次。</p></details></div>`, action:{ id:'shortcuts', label:'去设置里改快捷键' } }
];
function formatShortcut(accelerator) {
  if (!accelerator) return '未设置';
  return accelerator.split('+').map(part => ({ CommandOrControl: 'Ctrl', Control: 'Ctrl', Command: 'Win', Super: 'Win', Alt: 'Alt', Shift: 'Shift' })[part] || part).join(' + ');
}
function guideWheel(mode) {
  const order = preferences.categoryOrder || ['data', 'images', 'references', 'versions'];
  const labels = preferences.categoryLabels || {};
  const defaults = { data: '配套数据', images: '插图素材', references: '参考来源', versions: '历史版本' };
  const name = key => {
    const text = String(labels[key] || defaults[key]);
    return text.length > 5 ? `${text.slice(0, 4)}…` : text;
  };
  const angles = [-90, 0, 90, 180];
  const sector = (start, end, radius = 148, inner = 74, center = 160) => {
    const point = (angle, r) => { const rad = angle * Math.PI / 180; return [center + r * Math.cos(rad), center + r * Math.sin(rad)]; };
    const [x1, y1] = point(start, radius), [x2, y2] = point(end, radius), [x3, y3] = point(end, inner), [x4, y4] = point(start, inner);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${radius} ${radius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} A${inner} ${inner} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)}Z`;
  };
  return `<div class="guide-figure"><svg viewBox="0 0 320 320" role="img" aria-label="圆盘结构示意">
    ${order.map((key, index) => {
      const angle = angles[index], rad = angle * Math.PI / 180;
      const x = 160 + 111 * Math.cos(rad), y = 160 + 111 * Math.sin(rad);
      return `<path class="guide-sector ${key}" d="${sector(angle - 44, angle + 44)}"${mode === 'main' ? ' opacity=".55"' : ''}/><text class="guide-sector-label" x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle">${esc(name(key))}</text>`;
    }).join('')}
    <circle class="guide-core" cx="160" cy="160" r="72"/>
    <text class="guide-core-label" x="160" y="154" text-anchor="middle">主文件</text>
    <text class="guide-core-sub" x="160" y="176" text-anchor="middle">阅读起点</text>
  </svg><p class="guide-figure-note">${mode === 'main' ? '第一步只有圆心需要有内容' : '圆心 + 四个方向各放一类材料'}</p></div>`;
}
const GUIDE_NAV = ['总览', '界面入口', '主文件', '关联材料', '写说明', '标状态', '悬浮球', '检查导出', '保存继续', '快捷键'];
let guideStep = 0, guideOnboarding = false, guideVersionRequired = 0;
function renderGuide() {
  const step = GUIDE_STEPS[guideStep], last = guideStep === GUIDE_STEPS.length - 1;
  const host = $('#guide');
  if (!host) return;
  host.innerHTML = `<ol class="guide-progress" aria-label="引导进度">${GUIDE_STEPS.map((item, index) => `<li class="${index === guideStep ? 'active' : ''} ${index < guideStep ? 'done' : ''}"><span>${index + 1}</span><em>${GUIDE_NAV[index] || ''}</em></li>`).join('')}</ol>
    <div class="guide-body"><p class="guide-kicker">第 ${guideStep + 1} / ${GUIDE_STEPS.length} 步</p><h3 class="guide-title">${esc(step.title)}</h3><p class="guide-lead">${esc(step.lead)}</p>${step.body()}</div>`;
  $('#modal-actions').innerHTML = `${guideStep > 0 ? '<button class="secondary" id="guide-prev">上一步</button>' : ''}<button class="secondary" id="guide-skip">跳过引导</button><button class="primary" id="guide-next">${last ? '开始使用' : '下一步'}</button>`;
  if ($('#guide-prev')) $('#guide-prev').onclick = () => { guideStep = Math.max(0, guideStep - 1); renderGuide(); };
  $('#guide-skip').onclick = () => closeGuide(true);
  $('#guide-next').onclick = () => { if (last) closeGuide(true); else { guideStep += 1; renderGuide(); } };
  if (step.action) {
    const button = document.createElement('button');
    button.className = 'secondary guide-action';
    button.id = `guide-action-${step.action.id}`;
    button.textContent = step.action.label;
    $('#modal-actions').prepend(button);
    button.onclick = async () => {
      closeGuide(true);
      try {
        if (step.action.id === 'pick-main') { await enterWorkspace(); $('#main-drop').click(); }
        else if (step.action.id === 'handoff') { await enterWorkspace(); $('#check-handoff').click(); }
        else if (step.action.id === 'startup') { await openSettings(); $('#settings-floating')?.scrollIntoView({ block: 'start' }); }
        else if (step.action.id === 'shortcuts') { await openSettings(); $('#settings-storage')?.scrollIntoView({ block: 'start' }); }
      } catch (error) { toast(error.message, true); }
    };
  }
  $('#modal-body').scrollTop = 0;
}
function closeGuide(markSeen) {
  $('#modal').close();
  if (markSeen && guideOnboarding) call('set-preferences', { onboardingSeen: true, onboardingVersion: guideVersionRequired }).then(applyPreferences).catch(() => {});
  guideOnboarding = false;
}
function openHelpGuide(onboarding = false) {
  guideOnboarding = onboarding;
  guideStep = 0;
  openModal(onboarding ? '欢迎使用 File Orbit' : '使用 File Orbit', '<div class="guide" id="guide"></div>', '');
  renderGuide();
}
document.addEventListener('keydown', event => {
  if (!$('#guide') || !$('#modal').open) return;
  if (event.key === 'ArrowRight') { event.preventDefault(); $('#guide-next')?.click(); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); $('#guide-prev')?.click(); }
});
$('#help').onclick = () => openHelpGuide(false);
window.orbit.onAssignFiles(async request => {
  await initialization;
  let payload;
  try { payload = { requestId: request.requestId, ok: true, value: await assignFromPicker(request) }; }
  catch (error) { payload = { requestId: request.requestId, ok: false, error: error.message || '放入失败，请重试。' }; }
  await call('assign-done', payload).catch(() => {});
});
$('#modal-close').innerHTML = icon('close');
$('#new-menu-btn').innerHTML = icon('chevron');
$('#open-menu-btn').innerHTML = icon('chevron');
$('#modal-close').onclick = () => $('#modal').close();
$('#modal').addEventListener('click', event => { if (event.target === $('#modal')) { const r = $('#modal').getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) $('#modal').close(); } });
function eventKeyName(event) {
  const code = event.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  return code;
}
function matchesShortcut(event, accelerator) {
  if (!accelerator) return false;
  const parts = accelerator.split('+'), key = parts.pop();
  const needCtrl = parts.includes('CommandOrControl') || parts.includes('Control');
  const needAlt = parts.includes('Alt');
  const needShift = parts.includes('Shift');
  const needMeta = parts.includes('Super') || parts.includes('Command');
  if (event.ctrlKey !== needCtrl || event.altKey !== needAlt || event.shiftKey !== needShift || event.metaKey !== needMeta) return false;
  const name = eventKeyName(event);
  return name === key || (event.key.length === 1 && event.key.toUpperCase() === key);
}
function autoGrowTextarea(el) {
  if (!el) return;
  const max = 460;
  el.style.height = 'auto';
  const next = Math.min(Math.max(el.scrollHeight, 60), max);
  el.style.height = next + 'px';
  el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
}
document.addEventListener('input', event => {
  if (event.target.matches?.('textarea[data-auto-grow]')) autoGrowTextarea(event.target);
});
document.addEventListener('keydown', event => {
  if (document.body.classList.contains('settings-open')) return;
  if (matchesShortcut(event, preferences.shortcuts?.save)) { event.preventDefault(); $('#save-project').click(); return; }
  if (matchesShortcut(event, preferences.shortcuts?.undo) && !$('#modal').open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { event.preventDefault(); $('#undo').click(); }
});
let allowWindowClose = false, closingRequested = false;
async function prepareClose() {
  if (closingRequested) return;
  closingRequested = true;
  await initialization;
  clearTimeout(saving);
  try { await call('close-ready', project); allowWindowClose = true; await call('finish-close'); }
  catch (error) { closingRequested = false; toast(`关闭前保存草稿失败：${error.message}。请先尝试保存项目。`, true); }
}
window.orbit.onPrepareClose(prepareClose);
window.addEventListener('beforeunload', event => {
  if (allowWindowClose) return;
  event.preventDefault(); event.returnValue = false;
  call('background').catch(error => toast(error.message, true));
});
(async () => {
  try {
    const result = await call('bootstrap');
    project = result.project;
    guideVersionRequired = result.guideVersion || 1;
    applyPreferences(result.preferences);
    await refreshMissing();
    render();
    if (preferences.onboardingVersion !== guideVersionRequired) setTimeout(() => openHelpGuide(true), 250);
    if (result.warning) toast(result.warning, true);
    else if (missingIds.size) toast(`有 ${missingIds.size} 个原文件找不到，可在工作区重新定位`, true);
  } catch (error) { render(); toast(error.message, true); }
  finally { document.body.classList.remove('booting'); document.body.dataset.ready = 'true'; initialized(); }
})();
