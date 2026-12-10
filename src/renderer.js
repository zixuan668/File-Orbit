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
  {
    nav: '总览',
    title: 'File Orbit 帮你把一次交付打包清楚',
    lead: '它不只是一个压缩工具。文件发出去以后，对方能看懂先看哪份、每份材料做什么用、哪一版才是最终稿。',
    body: () => `<div class="guide-points">
      <div class="guide-point"><strong>一个圆心，四种关联</strong><p>主文件放在圆心，其余材料按用途放在四周，文件之间的关系第一次被记录下来。</p></div>
      <div class="guide-point"><strong>说明跟着文件一起走</strong><p>用途、状态、版本号、整理人都会写进交付包，接收者打开就能看到。</p></div>
      <div class="guide-point"><strong>原文件不会被改动</strong><p>软件只读取路径和内容快照，整理、导出、分享都不会修改你的原始文件。</p></div>
    </div>`
  },
  {
    nav: '放主文件',
    title: '第一步：把主文件放进圆心',
    lead: '主文件是接收者应该最先打开的那一份，比如课程报告、方案文档或论文正文。',
    body: () => `${guideWheel('main')}<div class="guide-points">
      <div class="guide-point"><strong>怎么放</strong><p>在圆盘上点击圆心选择文件，也可以直接从资源管理器把文件拖到圆心。</p></div>
      <div class="guide-point"><strong>只有一份</strong><p>主文件只能有一个。换成新主文件时，旧主文件会自动归到“历史版本”，不会被删除。</p></div>
    </div><p class="guide-note">主文件不等于“已定稿”。它只表示阅读起点，是否定稿由后面的状态标记决定。</p>`
  },
  {
    nav: '放关联材料',
    title: '第二步：把配套材料放到四周',
    lead: '圆盘四个方向各代表一类材料，点击扇区选择文件，或把文件拖进对应扇区。',
    body: () => `${guideWheel('all')}<div class="guide-points">
      <div class="guide-point"><strong>四个分类分别放什么</strong><p>${esc(preferences.categoryLabels?.data || '配套数据')}：表格与数据集；${esc(preferences.categoryLabels?.images || '插图素材')}：截图与设计稿；${esc(preferences.categoryLabels?.references || '参考来源')}：文献与原始资料；${esc(preferences.categoryLabels?.versions || '历史版本')}：旧稿与备份。</p></div>
      <div class="guide-point"><strong>名字和方向都能改</strong><p>如果这四个分类不符合你的习惯，可以在“设置 → 悬浮工具 → 圆盘上的四个分类”里改名、换方向，旁边有实时预览。</p></div>
    </div><p class="guide-note">同一个文件重复添加会被识别并提示，不会产生两份副本。</p>`
  },
  {
    nav: '说明与状态',
    title: '第三步：给每份材料补一句说明',
    lead: '说明是接收者最需要的信息。进入工作区后，点选任意材料即可填写用途、状态、版本号和整理人。',
    body: () => `<div class="guide-status">${[['未标注', '还没写用途，交付检查会提醒'], ['草稿', '内容还会改，先别当最终版'], ['待修改', '已发现问题，需要再改一版'], ['已定稿', '可以交付的最终版本'], ['历史版本', '保留备查，默认不打包']].map(([label, text]) => `<div class="guide-status-row"><span class="status-chip status-${({ '未标注': 'unspecified', '草稿': 'draft', '待修改': 'needsChanges', '已定稿': 'final', '历史版本': 'history' })[label]}">${label}</span><span>${text}</span></div>`).join('')}</div><div class="guide-points">
      <div class="guide-point"><strong>不想一份份写</strong><p>用“集中写说明”可以一次处理多份材料，还能只看待补说明的条目。</p></div>
      <div class="guide-point"><strong>写错了</strong><p>Ctrl + Z 或“撤销”按钮可以回退整理操作，最多 50 步。</p></div>
    </div>`
  },
  {
    nav: '悬浮球',
    title: '随时收起，也随时叫回来',
    lead: '点右上角的“收起”按钮，软件会缩成一枚悬浮球留在桌面上；点一下悬浮球，圆盘就会在鼠标旁边展开。',
    body: () => `<div class="guide-flow"><span class="guide-pill">悬浮球</span><span class="guide-arrow">→</span><span class="guide-pill">悬浮圆盘</span><span class="guide-arrow">→</span><span class="guide-pill">工作区</span></div><div class="guide-points">
      <div class="guide-point"><strong>打开时显示成什么，可以自己定</strong><p>进入“设置 → 悬浮工具 → 启动时打开”，可以选择启动后直接显示桌面悬浮球、悬浮圆盘，或者工作区。</p></div>
      <div class="guide-point"><strong>圆盘也能调</strong><p>同一页还能改圆盘大小、是否始终置顶、悬浮球不透明度。</p></div>
    </div><button class="secondary" id="guide-open-startup">现在去设置启动方式</button>`
  },
  {
    nav: '交付',
    title: '第四步：检查后交付',
    lead: '填好说明，先点“交付检查”，确认主文件、缺失文件和空说明都处理完，再选择交付方式。',
    body: () => `<div class="guide-options">
      <div class="guide-option"><strong>导出文件包（ZIP）</strong><p>包含全部材料、“先看这里.html”说明页和文件清单，适合发给任何人，离线也能看。推荐用于正式提交。</p></div>
      <div class="guide-option"><strong>生成只读链接</strong><p>同一局域网内的人可以直接打开成果页并下载材料，不用安装软件。需要本软件保持运行，停止分享或退出后失效。</p></div>
    </div><p class="guide-note">只读链接不是互联网公开链接。跨网络、长期保存或需要留档时，请使用 ZIP 文件包。</p>`
  },
  {
    nav: '设置与快捷键',
    title: '几个值得先知道的快捷键',
    lead: '下面这些都可以在“设置 → 数据与快捷键”里改成你习惯的组合。修改后立即生效。',
    body: () => `<div class="guide-keys">${[['放入选中的文件', preferences.shortcuts?.capture], ['展开 / 收起圆盘', preferences.shortcuts?.panel], ['保存项目', preferences.shortcuts?.save], ['撤销整理', preferences.shortcuts?.undo]].map(([label, accelerator]) => `<div class="guide-key-row"><span>${label}</span><kbd>${esc(formatShortcut(accelerator))}</kbd></div>`).join('')}</div><p class="guide-note">首次使用时建议先放一份主文件试试。所有操作都能撤销，不会改动原文件。</p>`
  }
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
let guideStep = 0, guideOnboarding = false, guideVersionRequired = 0;
function renderGuide() {
  const step = GUIDE_STEPS[guideStep], last = guideStep === GUIDE_STEPS.length - 1;
  const host = $('#guide');
  if (!host) return;
  host.innerHTML = `<ol class="guide-progress" aria-label="引导进度">${GUIDE_STEPS.map((item, index) => `<li class="${index === guideStep ? 'active' : ''} ${index < guideStep ? 'done' : ''}"><span>${index + 1}</span><em>${item.nav}</em></li>`).join('')}</ol>
    <div class="guide-body"><p class="guide-kicker">第 ${guideStep + 1} / ${GUIDE_STEPS.length} 步</p><h3 class="guide-title">${esc(step.title)}</h3><p class="guide-lead">${esc(step.lead)}</p>${step.body()}</div>`;
  $('#modal-actions').innerHTML = `${guideStep > 0 ? '<button class="secondary" id="guide-prev">上一步</button>' : ''}<button class="secondary" id="guide-skip">跳过引导</button><button class="primary" id="guide-next">${last ? '开始使用' : '下一步'}</button>`;
  if ($('#guide-prev')) $('#guide-prev').onclick = () => { guideStep = Math.max(0, guideStep - 1); renderGuide(); };
  $('#guide-skip').onclick = () => closeGuide(true);
  $('#guide-next').onclick = () => { if (last) closeGuide(true); else { guideStep += 1; renderGuide(); } };
  if ($('#guide-open-startup')) $('#guide-open-startup').onclick = async () => {
    closeGuide(true);
    await openSettings().catch(error => toast(error.message, true));
    $('#settings-floating')?.scrollIntoView({ block: 'start' });
  };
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
