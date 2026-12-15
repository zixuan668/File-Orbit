// Selection is scoped to visible materials. Project mutations still use one undo checkpoint.
const bulkSelected = new Set();
let selectionAnchor = null, inspectorSelection = undefined, inspectorTab = 'file';
let wheelCollapsed = localStorage.getItem('wheel-collapsed') === 'true';
const visibleFileIds = () => [...document.querySelectorAll('#file-list .file-row')].map(row => row.dataset.id);

function showInspectorTab(tab, focus = false) {
  inspectorTab = tab;
  for (const key of ['file', 'delivery']) {
    const active = key === tab, button = document.querySelector('#tab-' + key);
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    document.querySelector('#inspector-' + key).hidden = !active;
  }
  document.querySelector('.inspector-scroll').scrollTop = 0;
  if (focus) document.querySelector('#tab-' + tab).focus();
}
function syncInspectorSelection(file) {
  if (inspectorSelection === (file?.id || null)) return;
  inspectorSelection = file?.id || null;
  showInspectorTab(file ? 'file' : 'delivery');
}
document.querySelectorAll('.inspector-tabs button').forEach(button => {
  button.onclick = () => showInspectorTab(button.id.slice(4));
  button.onkeydown = event => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      showInspectorTab(event.key === 'Home' ? 'file' : event.key === 'End' ? 'delivery' : inspectorTab === 'file' ? 'delivery' : 'file', true);
    }
  };
});
function syncWorkspaceView() {
  document.body.classList.toggle('wheel-collapsed', wheelCollapsed);
  const button = document.querySelector('#toggle-wheel');
  button.textContent = wheelCollapsed ? '展开圆盘' : '收起圆盘';
  button.setAttribute('aria-expanded', String(!wheelCollapsed));
  button.hidden = preferences.layout === 'list';
  document.querySelectorAll('#wheel .sector').forEach(sector => {
    sector.classList.toggle('category-active', sector.dataset.relation === filter);
    sector.setAttribute('aria-pressed', String(sector.dataset.relation === filter));
  });
}
document.querySelector('#toggle-wheel').onclick = () => {
  const panel = document.querySelector('#orbit-panel');
  panel.classList.add('folding');
  wheelCollapsed = !wheelCollapsed;
  localStorage.setItem('wheel-collapsed', String(wheelCollapsed));
  syncWorkspaceView();
  // A second click reverses the transition. Only the last toggle may clear it.
  const resizing = () => panel.getAnimations().find(animation => animation.transitionProperty === 'height');
  const finish = () => { if (!resizing()) panel.classList.remove('folding'); };
  const resize = resizing();
  if (resize) resize.finished.then(finish, finish);
  else finish();
};
function selectCategory(relation) {
  if (busy) return;
  filter = relation;
  bulkSelected.clear(); selectionAnchor = null;
  render();
}

const selectionLabel = document.createElement('label');
selectionLabel.innerHTML = '<input type="checkbox" id="select-visible">全选';
document.querySelector('.file-filters').prepend(selectionLabel);
const bulkBar = document.createElement('div');
bulkBar.id = 'bulk-toolbar'; bulkBar.hidden = true; bulkBar.setAttribute('role', 'region'); bulkBar.setAttribute('aria-label', '批量整理');
bulkBar.innerHTML = '<strong id="bulk-count" role="status"></strong><select id="bulk-relation" aria-label="批量更改分类"><option value="">更改分类</option></select><select id="bulk-status" aria-label="批量更改状态"><option value="">更改状态</option></select><button id="bulk-remove" class="secondary">移除</button><button id="bulk-clear" class="quiet">取消选择</button>';
document.querySelector('#file-list').before(bulkBar);
function syncBulkSelection() {
  const visible = new Set(visibleFileIds());
  for (const id of bulkSelected) if (!visible.has(id)) bulkSelected.delete(id);
  for (const row of document.querySelectorAll('#file-list .file-row')) {
    const checked = bulkSelected.has(row.dataset.id);
    row.classList.toggle('bulk-selected', checked);
    row.querySelector('[data-select-id]').checked = checked;
    row.querySelector('[data-select-id]').disabled = busy;
  }
  const all = document.querySelector('#select-visible');
  all.checked = visible.size > 0 && bulkSelected.size === visible.size;
  all.indeterminate = bulkSelected.size > 0 && bulkSelected.size < visible.size;
  all.disabled = busy || !visible.size;
  bulkBar.hidden = !bulkSelected.size;
  document.querySelector('#bulk-count').textContent = `已选 ${bulkSelected.size} 份`;
  document.querySelector('#bulk-relation').innerHTML = '<option value="">更改分类</option>' + Object.entries(labels).map(([key,label]) => `<option value="${key}" ${key === 'main' && bulkSelected.size > 1 ? 'disabled' : ''}>${esc(label)}</option>`).join('');
  document.querySelector('#bulk-status').innerHTML = '<option value="">更改状态</option>' + Object.entries(statusLabels).map(([key,label]) => `<option value="${key}">${esc(label)}</option>`).join('');
  bulkBar.querySelectorAll('button,select').forEach(control => control.disabled = busy);
}
function selectWorkspaceFile(id, event = {}) {
  if (busy) return;
  const ids = visibleFileIds();
  if (event.shiftKey && selectionAnchor && ids.includes(selectionAnchor)) {
    const [a,b] = [ids.indexOf(selectionAnchor), ids.indexOf(id)].sort((a,b) => a-b);
    if (!event.ctrlKey && !event.metaKey) bulkSelected.clear();
    ids.slice(a,b+1).forEach(key => bulkSelected.add(key));
  } else if (event.ctrlKey || event.metaKey || event.target?.closest('.file-check')) {
    if (!bulkSelected.size && selected && ids.includes(selected) && !event.target?.closest('.file-check')) bulkSelected.add(selected);
    bulkSelected.has(id) ? bulkSelected.delete(id) : bulkSelected.add(id);
    selectionAnchor = id;
  } else {
    bulkSelected.clear(); selectionAnchor = id;
  }
  selected = id;
  showInspectorTab('file');
  renderList(); renderEditor();
  const control = event.target?.closest('.file-check') ? '[data-select-id]' : '.file-select';
  document.querySelector(`#file-list [data-id="${CSS.escape(id)}"] ${control}`)?.focus({preventScroll:true});
}
document.querySelector('#select-visible').onchange = event => {
  bulkSelected.clear();
  if (event.target.checked) visibleFileIds().forEach(id => bulkSelected.add(id));
  syncBulkSelection();
};
document.querySelector('#bulk-clear').onclick = () => { bulkSelected.clear(); syncBulkSelection(); };
async function changeFileRelations(ids, relation) {
  if (busy) return;
  const files = project.files.filter(file => ids.includes(file.id));
  if (!files.length || !Object.hasOwn(labels, relation)) { toast('请拖到圆盘或左侧分类'); return; }
  if (relation === 'main' && files.length > 1) { toast('主文件只能有一份，请单独选择'); return; }
  if (files.every(file => file.relation === relation)) { toast('材料已在这个分类'); return; }
  if (relation === 'main' && project.files.some(file => file.relation === 'main') && !await confirmReplace('更换主文件', '当前主文件会归入历史版本。')) return;
  commit(() => {
    if (relation === 'main') project.files.forEach(file => { if (file.relation === 'main') file.relation = 'versions'; });
    files.forEach(file => file.relation = relation);
    selected = files[0].id;
  });
  toast(`已将 ${files.length} 份材料归入${labels[relation]}`, false, true);
}
document.querySelector('#bulk-relation').onchange = async event => {
  const relation = event.target.value; event.target.value = '';
  if (relation) await changeFileRelations([...bulkSelected], relation);
};
document.querySelector('#bulk-status').onchange = event => {
  const status = event.target.value; event.target.value = '';
  if (!status || busy) return;
  const files = project.files.filter(file => bulkSelected.has(file.id) && (file.status || 'unspecified') !== status);
  if (!files.length) return;
  commit(() => files.forEach(file => file.status = status));
  toast(`已更新 ${files.length} 份材料的状态`, false, true);
};
function removeWorkspaceFiles(ids) {
  if (busy || !ids.length) return;
  commit(() => {
    project.files = project.files.filter(file => !ids.includes(file.id));
    if (ids.includes(selected)) selected = null;
    ids.forEach(id => { missingIds.delete(id); changedDiskMap.delete(id); bulkSelected.delete(id); });
  });
  toast(`已移除 ${ids.length} 份材料，原文件仍保留`, false, true);
}
document.querySelector('#bulk-remove').onclick = () => removeWorkspaceFiles([...bulkSelected]);

function focusListFile(id, event = {}) {
  selectWorkspaceFile(id, event);
  document.querySelector(`#file-list [data-id="${CSS.escape(id)}"] .file-select`)?.focus({preventScroll:true});
  document.querySelector(`#file-list [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'nearest'});
}
function handleFileKeys(event) {
  const row = event.target.closest('.file-row');
  if (!row || busy || !event.target.matches('.file-select, [data-select-id]')) return;
  const ids = visibleFileIds(), index = ids.indexOf(row.dataset.id);
  if(event.key==='F2'&&event.target.matches('.file-select')){
    event.preventDefault();editInlineNote(row.querySelector('.file-note'));return;
  }
  if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? ids.length-1 : Math.max(0,Math.min(ids.length-1,index+(event.key==='ArrowDown'?1:-1)));
    focusListFile(ids[target], {shiftKey:event.shiftKey});
  } else if (event.key === ' ' && event.target.matches('.file-select')) {
    event.preventDefault();
    const wasSelected = selected === row.dataset.id;
    if (!wasSelected) focusListFile(row.dataset.id);
    showInspectorTab('file');
    const details = document.querySelector('#file-preview details');
    if (details) details.open = wasSelected ? !details.open : true;
  } else if (event.key === 'Enter' && event.target.matches('.file-select')) {
    event.preventDefault(); focusListFile(row.dataset.id); document.querySelector('#file-note')?.focus();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
    event.preventDefault(); ids.forEach(id => bulkSelected.add(id)); syncBulkSelection();
  }
}
document.addEventListener('keydown', event => {
  if (document.querySelector('#modal').open || document.body.matches('.settings-open, .help-open, .is-floating')) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault(); closeFileMenu(); document.querySelector('#search').focus(); document.querySelector('#search').select();
  } else if (event.key === 'Escape' && bulkSelected.size && !event.target.matches('input,textarea,select')) {
    bulkSelected.clear(); syncBulkSelection();
  }
});

const fileMenu = document.createElement('div');
fileMenu.id = 'file-context-menu'; fileMenu.hidden = true; fileMenu.setAttribute('role','menu'); fileMenu.setAttribute('aria-label','文件操作'); fileMenu.setAttribute('popover','manual');
document.body.append(fileMenu);
let menuFileId = null;
function closeFileMenu(restore = false) {
  fileMenu.hidden = true;
  if (fileMenu.matches(':popover-open')) fileMenu.hidePopover();
  if (restore && menuFileId) document.querySelector(`#file-list [data-id="${CSS.escape(menuFileId)}"] .file-select`)?.focus();
}
document.querySelector('#file-list').addEventListener('contextmenu', event => {
  const row = event.target.closest('.file-row'); if (!row || busy) return;
  event.preventDefault(); menuFileId = row.dataset.id;
  selectWorkspaceFile(menuFileId);
  const file = project.files.find(file => file.id === menuFileId);
  fileMenu.innerHTML = '<button role="menuitem" data-file-action="open">打开文件</button><button role="menuitem" data-file-action="reveal">所在文件夹</button><button role="menuitem" data-file-action="copy">复制路径</button><button role="menuitem" data-file-action="relation">更改分类</button><button role="menuitem" data-file-action="remove">移除</button>';
  fileMenu.querySelector('[data-file-action=open]').disabled = missingIds.has(file.id);
  fileMenu.hidden = false; fileMenu.showPopover();
  const rect = fileMenu.getBoundingClientRect(), rowRect = document.querySelector(`#file-list [data-id="${CSS.escape(menuFileId)}"]`).getBoundingClientRect();
  fileMenu.style.left = Math.max(8,Math.min(event.clientX || rowRect.x, innerWidth-rect.width-8))+'px';
  fileMenu.style.top = Math.max(8,Math.min(event.clientY || rowRect.y, innerHeight-rect.height-8))+'px';
  fileMenu.querySelector('button:not(:disabled)').focus();
});
fileMenu.onclick = async event => {
  const action = event.target.dataset.fileAction, file = project.files.find(file => file.id === menuFileId);
  if (!action || !file) return;
  closeFileMenu(true);
  try {
    if (action === 'open') await openSourceFile(file.id);
    if (action === 'reveal') await call('reveal-file', file.path);
    if (action === 'copy') { await call('copy-text', file.path); toast('文件路径已复制'); }
    if (action === 'relation') { showInspectorTab('file'); document.querySelector('#file-relation').focus(); }
    if (action === 'remove') removeWorkspaceFiles([file.id]);
  } catch (error) { toast(error.message,true); }
};
fileMenu.onkeydown = event => {
  if (event.key === 'Escape') { event.preventDefault(); closeFileMenu(true); }
  if (['ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
    event.preventDefault(); const buttons = [...fileMenu.querySelectorAll('button:not(:disabled)')], index = buttons.indexOf(document.activeElement);
    buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  }
  if (event.key === 'Tab') closeFileMenu(true);
};
document.addEventListener('pointerdown', event => { if (!fileMenu.contains(event.target)) closeFileMenu(); });
window.addEventListener('blur', () => closeFileMenu());

let floatingIdleTimer = null, floatingWindowVisible = true, collectionFeedbackTimer = null;
function resetFloatingIdle() {
  clearTimeout(floatingIdleTimer);
  if (preferences.windowMode !== 'floating' || !preferences.floatingAutoHide || !floatingWindowVisible) return;
  floatingIdleTimer = setTimeout(() => {
    if (busy || pendingNativeDialogs || document.querySelector('#modal').open || document.body.classList.contains('is-dragging')) { resetFloatingIdle(); return; }
    if (preferences.windowMode === 'floating' && preferences.floatingAutoHide) call('background').catch(error => toast(error.message,true));
  },15000);
}
function notifyFloatingCollection(count) {
  if (preferences.windowMode !== 'floating') return;
  clearTimeout(collectionFeedbackTimer);
  document.querySelector('#collection-status').textContent = `已收集 ${count} 份`;
  collectionFeedbackTimer = setTimeout(updateCollectionStatus,1800);
  call('floating-collected',count).catch(()=>{});
}
for (const name of ['pointermove','pointerdown','keydown','dragover','drop']) document.addEventListener(name,resetFloatingIdle,{passive:true});
for (const name of ['pointerdown','keydown']) document.addEventListener(name,()=>{if(preferences.windowMode==='floating')call('floating-activity').catch(()=>{});},{passive:true});
window.addEventListener('focus',resetFloatingIdle);
document.addEventListener('visibilitychange',resetFloatingIdle);
window.orbit.onPreferences(resetFloatingIdle);
window.orbit.onVisibility(visible => {
  floatingWindowVisible = visible;
  if(!visible)workspaceMotion?.cancel();
  // Keep the last transparent frame until the next reveal, including a quick reopen.
  const state = document.body.dataset;
  if (!visible && state.panel === 'closing') state.panel = 'start';
  if (visible && state.panel === 'start') delete state.panel;
  resetFloatingIdle();
});

let workspaceMotion;
window.orbit.onPanelMotion(({ open, drag, x, y, id }) => {
  const { body } = document;
  const wheel = document.querySelector('.wheel-wrap');
  const reversing = open && body.dataset.panel === 'closing';
  const reduced = preferences.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  workspaceMotion?.cancel();
  if(!reduced&&!body.classList.contains('is-floating')){
    const compact={opacity:0,transform:`translate(${x-innerWidth/2}px,${y-innerHeight/2}px) scale(.085)`};
    const expanded={opacity:1,transform:'translate(0,0) scale(1)'};
    workspaceMotion=body.animate(open?[compact,expanded]:[expanded,compact],{duration:open?290:220,easing:open?'cubic-bezier(.18,.8,.22,1)':'cubic-bezier(.48,0,.85,.45)',fill:'forwards'});
    workspaceMotion.onfinish=()=>{if(!open)window.orbit.panelFolded(id);else workspaceMotion.cancel();};
    return;
  }
  if (reduced || !body.classList.contains('is-floating')) {
    delete body.dataset.panel;
    if (!open) window.orbit.panelFolded(id);
    return;
  }
  if (!reversing) {
    // The ball may be on either side, or above/below the centre near a screen edge.
    const edge = x < innerWidth / 2 ? '4%' : '96%';
    const vertical = Math.max(8, Math.min(92, 100 * (y - 10) / wheel.offsetHeight));
    wheel.style.transformOrigin = edge + ' ' + vertical + '%';
  }
  if (open) {
    if (!reversing || drag) {
      body.dataset.panel = drag ? 'drag-start' : 'start';
      // Establish the starting frame before the native surface becomes visible.
      getComputedStyle(wheel).opacity;
    }
    body.dataset.panel = drag ? 'drag' : 'open';
    return;
  }
  body.dataset.panel = 'closing';
  const transitions = wheel.getAnimations().filter(animation => animation instanceof CSSTransition);
  Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
    if (body.dataset.panel === 'closing') window.orbit.panelFolded(id);
  });
});
