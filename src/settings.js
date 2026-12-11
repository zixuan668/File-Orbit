const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const CATEGORY_SLOTS = ['上方', '右侧', '下方', '左侧'];
const CATEGORY_META = {
  data: { label: '配套数据', hint: '表格、数据集、源码等支撑材料', path: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10M15 10v10"/>' },
  images: { label: '插图素材', hint: '截图、设计稿、演示配图', path: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-4 4-2-2-4 4"/>' },
  references: { label: '参考来源', hint: '文献、链接说明、原始问卷', path: '<path d="M4 5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M14 3v6h6"/>' },
  versions: { label: '历史版本', hint: '旧稿、修改前备份', path: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>' }
};
const SHORTCUT_META = [
  ['capture', '放入选中的文件', '在资源管理器选中文件后按下，直接弹出放入圆盘', true],
  ['captureAlt', '备用放入组合', '与上一条功能相同，可按习惯保留或关闭', true],
  ['panel', '展开 / 收起悬浮圆盘', '在任何程序里都能唤出圆盘', true],
  ['save', '保存项目', '仅在工作区内生效', false],
  ['undo', '撤销整理', '仅在工作区内生效', false]
];
document.querySelector('#settings-page').innerHTML = `
<aside class="settings-nav"><button id="settings-back" class="secondary">返回</button><h1>设置</h1><nav aria-label="设置分类"><a href="#settings-appearance">外观</a><a href="#settings-floating">悬浮工具</a><a href="#settings-categories">圆盘分类</a><a href="#settings-collection">收集与交付</a><a href="#settings-shortcuts">快捷键</a><a href="#settings-storage">数据</a></nav></aside>
<main class="settings-content"><div class="settings-inner">
<div class="settings-page-heading"><h2 id="settings-title">外观</h2><span id="preferences-state" role="status"></span></div>
<section id="settings-appearance" class="settings-section">
<label class="preference-row"><span>界面模式</span><select data-preference="themeMode"><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
<div class="color-setting"><h3>强调色</h3><div class="accent-grid" role="group" aria-label="强调色"><button type="button" class="accent-choice" data-accent="violet" aria-pressed="false"><i style="background:#6150a3"></i><span>紫罗兰</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="blue" aria-pressed="false"><i style="background:#286681"></i><span>湖蓝</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="green" aria-pressed="false"><i style="background:#3d7057"></i><span>松绿</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="graphite" aria-pressed="false"><i style="background:#494953"></i><span>石墨</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="rose" aria-pressed="false"><i style="background:#9b405d"></i><span>玫瑰</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="amber" aria-pressed="false"><i style="background:#8b5b1b"></i><span>琥珀</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="teal" aria-pressed="false"><i style="background:#21736d"></i><span>青碧</span><span class="accent-check" aria-hidden="true">✓</span></button><button type="button" class="accent-choice" data-accent="indigo" aria-pressed="false"><i style="background:#4658a1"></i><span>靛青</span><span class="accent-check" aria-hidden="true">✓</span></button></div><div class="appearance-preview" aria-label="配色预览"><span class="preview-file">课程报告.docx</span><span class="preview-selection">已选中</span><span class="preview-button">导出文件包</span></div></div>
<div class="settings-group"><h3>工作区</h3>
<label class="preference-row"><span>默认视图</span><select data-preference="layout"><option value="orbit">圆盘</option><option value="list">列表</option></select></label>
<label class="preference-row"><span>列表密度</span><select data-preference="density"><option value="standard">舒适</option><option value="compact">紧凑</option></select></label>
<label class="preference-row"><span>显示版本号与整理人</span><input type="checkbox" data-preference="showMetadata"></label></div></section>
<section id="settings-floating" class="settings-section" hidden>
<label class="preference-row"><span>启动界面</span><select data-preference="startupMode"><option value="ball">悬浮球</option><option value="floating">悬浮圆盘</option><option value="workspace">工作区</option></select></label>
<div class="floating-settings-grid"><div class="settings-group"><h3>悬浮圆盘</h3>
<label class="preference-row"><span>大小</span><select data-preference="floatingSize"><option value="small">小</option><option value="medium">中</option><option value="large">大</option></select></label>
<label class="preference-row"><span>始终置顶</span><input type="checkbox" data-preference="floatingOnTop"></label>
<label class="preference-row"><span>闲置 15 秒收起</span><input type="checkbox" data-preference="floatingAutoHide"></label>
<button id="try-floating" class="secondary">展开圆盘</button></div>
<div class="settings-group"><h3>悬浮球</h3>
<label class="preference-row"><span>不透明度</span><div class="range-setting"><input aria-label="悬浮球不透明度" type="range" min="60" max="100" step="5" data-preference="ballOpacity"><output id="opacity-value">100%</output></div></label>
<label class="preference-row"><span>拖动后贴边吸附</span><input type="checkbox" data-preference="ballSnap"></label>
<label class="preference-row"><span>拖入文件时展开圆盘</span><input type="checkbox" data-preference="ballDragExpand"></label>
<button id="try-ball" class="secondary">收起为悬浮球</button></div></div></section>
<section id="settings-categories" class="settings-section" hidden><div class="category-editor">
  <div class="category-editor-head">
    <div><h3>分类名称与位置</h3></div>
    <button id="reset-categories" class="secondary small">恢复默认</button>
  </div>
  <div class="category-editor-body">
    <div class="wheel-preview" id="wheel-preview" aria-live="polite"></div>
    <div class="category-cards">${['data', 'images', 'references', 'versions'].map(key => `
      <div class="category-card" data-category-card="${key}">
        <div class="category-card-head">
          <span class="category-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_META[key].path}</svg></span>
          <div class="category-card-title"><strong data-category-original="${key}">${CATEGORY_META[key].label}</strong></div>

        </div>
        <label class="category-field">显示名称<input maxlength="12" data-category-label="${key}" placeholder="${CATEGORY_META[key].label}" aria-label="${CATEGORY_META[key].label}的显示名称"></label>
        <label class="category-field">放在圆盘<select data-category-slot="${key}" aria-label="${CATEGORY_META[key].label}放在圆盘的哪个方向">${CATEGORY_SLOTS.map((slot, index) => `<option value="${index}">${slot}</option>`).join('')}</select></label>
      </div>`).join('')}</div>
  </div>
</div>
</section>
<section id="settings-collection" class="settings-section" hidden>
<label class="preference-row"><span>填写说明</span><select data-preference="descriptionMode"><option value="later">先收集，稍后填写</option><option value="each">每次添加后填写</option></select></label>
<label class="preference-row"><span>压缩策略</span><select data-preference="compressionMode"><option value="smart">智能加速</option><option value="max">体积优先</option><option value="store">仅打包</option></select></label>
<div class="settings-group"><h3>历史版本</h3><label class="preference-row"><span>新项目默认包含</span><input type="checkbox" data-preference="defaultIncludeHistory"></label><label class="preference-row"><span>当前项目包含</span><input type="checkbox" id="include-history"></label></div></section>
<section id="settings-shortcuts" class="settings-section" hidden><div class="shortcut-settings">
  <h3>点击按键框修改快捷键</h3>

  <div class="shortcut-list">${SHORTCUT_META.map(([action, title, hint, global]) => `
    <div class="shortcut-row">
      <div class="shortcut-copy"><strong>${title}</strong><span class="shortcut-scope">${global ? '全局' : '工作区'}</span></div>
      <button class="shortcut-key" data-shortcut="${action}" type="button" aria-label="修改${title}快捷键">Ctrl + 1</button>
    </div>`).join('')}</div>
  <button id="reset-shortcuts" class="secondary">恢复默认快捷键</button>
</div></section>
<section id="settings-storage" class="settings-section" hidden><h3>本地草稿</h3><div class="settings-actions"><button id="settings-data" class="secondary">打开草稿文件夹</button><button id="settings-help" class="quiet">保存与恢复帮助</button></div></section>
</div></main>`;
let settingsReturnMode = 'workspace';
const accentPalettes = {
  rose: ['#9b405d','#81334c','#f8edf1','#bf758d','#e7c8d3','#efdae2'],
  amber: ['#8b5b1b','#714914','#f7f0e6','#b99058','#e5d2b7','#eee1cd'],
  teal: ['#21736d','#1b5c57','#e9f4f2','#6ca39d','#beddd8','#d7ebe7'],
  indigo: ['#4658a1','#354580','#eef0f8','#8593c4','#cbd1e9','#dfe3f1'],

  violet: ['#6150a3', '#51418e', '#f0edf7', '#9b8bcb', '#d6d0e4', '#e6e2ef'],
  blue: ['#286681', '#20546b', '#eaf2f6', '#6da3bc', '#c4dbe5', '#dceaf0'],
  green: ['#3d7057', '#305b46', '#edf3ef', '#78ab91', '#c7dcd0', '#ddebe3'],
  graphite: ['#494953', '#35353e', '#ededf0', '#8b8b96', '#d4d4dc', '#e4e4ea']
};
const darkAccentPalettes = {
  rose: ['#b85c7b','#c86f8d','#422c36','#e5a3bb','#744759','#543441'],
  amber: ['#a77837','#b88b4d','#3e3324','#d9b783','#6b5538','#4d3f2b'],
  teal: ['#398f88','#4b9f98','#203c39','#94cec7','#38635e','#2c4c48'],
  indigo: ['#7888c3','#8d9bd0','#2e344b','#b4c0eb','#4e5b87','#3b4566'],

  violet: ['#8673c6', '#9784d3', '#332d48', '#c7baf3', '#554b72', '#454052'],
  blue: ['#4b8dad', '#62a1bf', '#233a46', '#9ac6d9', '#36586a', '#304752'],
  green: ['#4d8b6d', '#63a17f', '#263c31', '#a2cfb6', '#3d5b4a', '#334a3e'],
  graphite: ['#70717e', '#858692', '#34353d', '#bcbec8', '#50515b', '#41424a']
};
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const windowIcons = {
  maximize: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>',
  restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="12" height="12" rx="1.5"/><path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
const defaultShortcuts = { capture: 'CommandOrControl+1', captureAlt: 'CommandOrControl+7', panel: 'CommandOrControl+Alt+O', save: 'CommandOrControl+S', undo: 'CommandOrControl+Z' };
const defaultCategoryLabels = { data: '配套数据', images: '插图素材', references: '参考来源', versions: '历史版本' };
const defaultCategoryOrder = ['data', 'images', 'references', 'versions'];

function formatAccelerator(accelerator) {
  if (!accelerator) return '未设置';
  return accelerator.split('+').map(part => ({ CommandOrControl: 'Ctrl', Control: 'Ctrl', Command: 'Win', Super: 'Win', Alt: 'Alt', Shift: 'Shift' })[part] || part).join(' + ');
}
function eventAccelerator(event) {
  const modifiers = [];
  if (event.ctrlKey) modifiers.push('CommandOrControl');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey) modifiers.push('Shift');
  if (event.metaKey) modifiers.push('Super');
  const code = event.code || '';
  let key = '';
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit\d$/.test(code)) key = code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(code)) key = code;
  else if (['Space', 'Tab', 'Enter', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'Up', 'Down', 'Left', 'Right', 'Comma', 'Period', 'Slash', 'Semicolon', 'Quote', 'BracketLeft', 'BracketRight', 'Backslash', 'Minus', 'Equal', 'Backquote'].includes(code)) key = code;
  if (!modifiers.length || !key) return null;
  return [...modifiers, key].join('+');
}
function renderShortcutButtons() {
  document.querySelectorAll('[data-shortcut]').forEach(button => {
    const action = button.dataset.shortcut;
    button.textContent = formatAccelerator(preferences.shortcuts?.[action] ?? defaultShortcuts[action]);
    button.classList.toggle('is-empty', !(preferences.shortcuts?.[action] ?? defaultShortcuts[action]));
  });
}
function previewSector(start, end) {
  const radius = 88, inner = 42, center = 100;
  const point = angle => { const rad = angle * Math.PI / 180; return [center + radius * Math.cos(rad), center + radius * Math.sin(rad)]; };
  const innerPoint = angle => { const rad = angle * Math.PI / 180; return [center + inner * Math.cos(rad), center + inner * Math.sin(rad)]; };
  const [x1, y1] = point(start), [x2, y2] = point(end), [x3, y3] = innerPoint(end), [x4, y4] = innerPoint(start);
  return `M${x1} ${y1} A${radius} ${radius} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${inner} ${inner} 0 0 0 ${x4} ${y4} Z`;
}
function renderCategoryPreview() {
  const el = document.querySelector('#wheel-preview');
  if (!el) return;
  const order = preferences.categoryOrder || defaultCategoryOrder;
  const labels = preferences.categoryLabels || defaultCategoryLabels;
  const angles = [-90, 0, 90, 180];
  el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="圆盘分类预览">
    ${order.map((key, index) => {
      const angle = angles[index], rad = angle * Math.PI / 180, x = 100 + 65 * Math.cos(rad), y = 100 + 65 * Math.sin(rad);
      return `<path class="preview-sector ${key}" d="${previewSector(angle - 44, angle + 44)}"/><text class="preview-label" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${escapeHtml(labels[key] || defaultCategoryLabels[key])}</text>`;
    }).join('')}
    <circle class="preview-core" cx="100" cy="100" r="38"/>
    <text class="preview-core-text" x="100" y="104" text-anchor="middle">主文件</text>
  </svg>`;
}
function syncCategorySettings() {
  const order = preferences.categoryOrder || defaultCategoryOrder;
  const labels = preferences.categoryLabels || defaultCategoryLabels;
  order.forEach((key, index) => {
    const slotLabel = document.querySelector(`[data-category-slotlabel="${key}"]`);
    if (slotLabel) slotLabel.textContent = CATEGORY_SLOTS[index];
  });
  document.querySelectorAll('[data-category-slot]').forEach(select => {
    const index = order.indexOf(select.dataset.categorySlot);
    select.value = String(index >= 0 ? index : 0);
  });
  document.querySelectorAll('[data-category-label]').forEach(input => {
    if (input.dataset.dirty !== 'true') input.value = labels[input.dataset.categoryLabel] || '';
  });
  renderCategoryPreview();
}
function updateMaximizeButton(maximized = false) {
  const btn = document.querySelector('#maximize-window');
  if (!btn) return;
  document.body.classList.toggle('is-maximized', !!maximized);
  btn.innerHTML = maximized ? windowIcons.restore : windowIcons.maximize;
  btn.title = maximized ? '还原窗口' : '最大化';
  btn.setAttribute('aria-label', btn.title);
  btn.setAttribute('aria-pressed', String(!!maximized));
}
function applyPersonalization() {
  if(preferences.windowMode==='floating') {
    if(typeof closeHelpCenter==='function')closeHelpCenter();
    document.querySelector('#settings-page').hidden=true;
    document.body.classList.remove('settings-open');
    updateMaximizeButton(false);
  }
  const settingsBtn = document.querySelector('#settings');
  if (settingsBtn) {
    if (document.body.classList.contains('settings-open')) settingsBtn.setAttribute('aria-current', 'page');
    else settingsBtn.removeAttribute('aria-current');
  }
  const dark = preferences.themeMode === 'dark' || (preferences.themeMode !== 'light' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const palette = (dark ? darkAccentPalettes : accentPalettes)[preferences.accent] || (dark ? darkAccentPalettes : accentPalettes).violet;
  ['--accent','--accent-hover','--soft','--focus','--accent-border','--accent-track'].forEach((name,i)=>document.documentElement.style.setProperty(name,palette[i]));
  const rgb=palette[0].slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  document.documentElement.style.setProperty('--on-accent',luminance>.179?'#111318':'#ffffff');
  document.body.classList.toggle('dense-list',preferences.density==='compact');
  document.body.classList.toggle('show-metadata',preferences.showMetadata===true);
  document.querySelectorAll('[data-accent]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.accent===preferences.accent)));
  syncCategorySettings();
  renderShortcutButtons();
  document.querySelectorAll('[data-preference]').forEach(input=>{
    const value=preferences[input.dataset.preference];
    if(input.type==='checkbox')input.checked=value===true;
    else input.value=input.dataset.preference==='ballOpacity'?Math.round((value??1)*100):value??input.options?.[0]?.value;
  });
  document.querySelector('#opacity-value').textContent=Math.round((preferences.ballOpacity??1)*100)+'%';
}
async function openSettingsPage() {
  if(busy||document.body.classList.contains('settings-open'))return;
  if(typeof closeHelpCenter==='function')closeHelpCenter();
  const menu = document.querySelector('#topbar-menu');
  if (menu) menu.hidden = true;
  settingsReturnMode=preferences.windowMode;
  if(settingsReturnMode==='floating')applyPreferences(await call('set-window-mode','workspace'));
  document.querySelector('#settings-page').hidden=false;
  document.body.classList.add('settings-open');applyPersonalization();
  document.querySelector('.settings-content')?.scrollTo({ top: 0 });
  document.querySelector('#settings-back').focus();
}
async function leaveSettings(mode=settingsReturnMode) {
  document.querySelector('#settings-page').hidden=true;document.body.classList.remove('settings-open');
  document.querySelector('#settings')?.removeAttribute('aria-current');
  if(preferences.windowMode!==mode)applyPreferences(await call('set-window-mode',mode));
  render();
}
function setupResizeHandles() {
  document.querySelectorAll('.resize-handle').forEach(handle => {
    let state = null, rafId = 0, pendingBounds = null;
    const edge = handle.dataset.resize;
    const flush = () => {
      rafId = 0;
      if (!pendingBounds) return;
      const next = pendingBounds;
      pendingBounds = null;
      call('window-resize', next).catch(() => {});
    };
    handle.addEventListener('pointerdown', async event => {
      if (event.button !== 0 || preferences.windowMode !== 'workspace') return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      const startBounds = await call('window-bounds').catch(() => null);
      if (!startBounds) return;
      state = { id: event.pointerId, startX: event.screenX, startY: event.screenY, bounds: startBounds };
    });
    handle.addEventListener('pointermove', event => {
      if (!state || event.pointerId !== state.id) return;
      const dx = event.screenX - state.startX, dy = event.screenY - state.startY;
      const next = { ...state.bounds };
      if (edge.includes('e')) next.width = Math.max(520, state.bounds.width + dx);
      if (edge.includes('s')) next.height = Math.max(620, state.bounds.height + dy);
      if (edge.includes('w')) {
        const w = Math.max(520, state.bounds.width - dx);
        next.x = state.bounds.x + (state.bounds.width - w);
        next.width = w;
      }
      if (edge.includes('n')) {
        const h = Math.max(620, state.bounds.height - dy);
        next.y = state.bounds.y + (state.bounds.height - h);
        next.height = h;
      }
      pendingBounds = next;
      if (!rafId) rafId = requestAnimationFrame(flush);
    });
    const end = event => {
      if (!state || event.pointerId !== state.id) return;
      if (rafId) { cancelAnimationFrame(rafId); flush(); }
      state = null;
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
}
function setupFloatingDrag() {
  let drag = null, rafId = 0, pendingPoint = null, suppressClickUntil = 0;
  function flush() {
    rafId = 0;
    if (!drag || !pendingPoint) return;
    window.orbit.drag('floating-drag-move', pendingPoint);
    pendingPoint = null;
  }
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !document.body.classList.contains('is-floating')) return;
    if (document.querySelector('#modal')?.open || event.target.closest('dialog, input, textarea, select')) return;
    drag = { id: event.pointerId, startX: event.screenX, startY: event.screenY, moved: false };
    window.orbit.drag('floating-drag-start', { x: event.screenX, y: event.screenY });
  });
  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(event.screenX - drag.startX, event.screenY - drag.startY) > 5) {
      drag.moved = true;
      document.body.classList.add('is-window-dragging');
      try { document.documentElement.setPointerCapture(event.pointerId); } catch {}
    }
    if (drag.moved) {
      pendingPoint = { x: event.screenX, y: event.screenY };
      if (!rafId) rafId = requestAnimationFrame(flush);
    }
  });
  const end = event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (rafId) { cancelAnimationFrame(rafId); flush(); }
    if (drag.moved) suppressClickUntil = Date.now() + 180;
    try { if (document.documentElement.hasPointerCapture(event.pointerId)) document.documentElement.releasePointerCapture(event.pointerId); } catch {}
    drag = null;
    document.body.classList.remove('is-window-dragging');
    window.orbit.drag('floating-drag-end');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  document.addEventListener('click', event => {
    if (Date.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
}
let recordingShortcut = null;
function stopRecordingShortcut(restore = true) {
  if (!recordingShortcut) return;
  const button = recordingShortcut;
  recordingShortcut = null;
  button.classList.remove('is-recording');
  if (restore) renderShortcutButtons();
  window.removeEventListener('keydown', onShortcutKeydown, true);
}
async function saveShortcut(action, accelerator) {
  const status = document.querySelector('#preferences-state');
  status.textContent = '正在保存…';
  try {
    applyPreferences(await call('set-preferences', { shortcuts: { [action]: accelerator } }));
    status.textContent = accelerator ? '快捷键已更新' : '已关闭该快捷键';
  } catch (error) {
    applyPersonalization();
    status.textContent = '保存失败';
    toast(error.message, true);
  }
}
function onShortcutKeydown(event) {
  if (!recordingShortcut) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === 'Escape') { stopRecordingShortcut(); return; }
  if (event.key === 'Backspace' || event.key === 'Delete') {
    const action = recordingShortcut.dataset.shortcut;
    stopRecordingShortcut();
    saveShortcut(action, '');
    return;
  }
  const accelerator = eventAccelerator(event);
  if (!accelerator) { recordingShortcut.textContent = '还需要 Ctrl / Alt / Shift'; return; }
  const action = recordingShortcut.dataset.shortcut;
  stopRecordingShortcut(false);
  saveShortcut(action, accelerator);
}
document.addEventListener('DOMContentLoaded',()=>{
  updateMaximizeButton(false);
  document.querySelector('#settings-back').innerHTML=icon('back')+'返回';
  const closeBtn = document.querySelector('#close-window');
  if (closeBtn) {
    closeBtn.innerHTML = windowIcons.close;
    closeBtn.onclick = () => call('background').catch(e => toast(e.message, true));
  }
  window.orbit.onMaximized?.(updateMaximizeButton);
  setupResizeHandles();
  setupFloatingDrag();
  document.querySelector('#settings-back').onclick=()=>leaveSettings().catch(e=>toast(e.message,true));
  document.querySelector('#try-floating').onclick=()=>leaveSettings('floating').catch(e=>toast(e.message,true));
  document.querySelector('#settings-data').onclick=()=>call('reveal-data').catch(e=>toast(e.message,true));
  document.querySelector('#maximize-window').onclick=async()=>{ const r = await call('window-maximize').catch(()=>null); if (r) updateMaximizeButton(r.maximized); };
  const opacityInput = document.querySelector('[data-preference="ballOpacity"]');
  if (opacityInput) opacityInput.oninput = () => { document.querySelector('#opacity-value').textContent = opacityInput.value + '%'; };
  document.querySelectorAll('[data-preference]').forEach(input=>input.onchange=async()=>{
    const key=input.dataset.preference, value=input.type==='checkbox'?input.checked:key==='ballOpacity'?Number(input.value)/100:input.value;
    const status=document.querySelector('#preferences-state');input.disabled=true;status.textContent='正在保存…';
    try {applyPreferences(await call('set-preferences',{[key]:value}));render();status.textContent='已保存';}
    catch(e){applyPersonalization();status.textContent='保存失败';toast(e.message,true);}
    finally{input.disabled=false;}
  });
  systemDark.addEventListener('change',()=>{if(preferences.themeMode==='system')applyPersonalization();});
  document.querySelectorAll('[data-category-label]').forEach(input=>{
    input.addEventListener('input',()=>{input.dataset.dirty='true';});
    input.onchange=async()=>{
      const key=input.dataset.categoryLabel,value=input.value,status=document.querySelector('#preferences-state');input.disabled=true;status.textContent='正在保存…';
      try{applyPreferences(await call('set-preferences',{categoryLabels:{[key]:value}}));render();status.textContent='已保存';}
      catch(e){applyPersonalization();status.textContent='保存失败';toast(e.message,true);}
      finally{input.disabled=false;delete input.dataset.dirty;input.value=preferences.categoryLabels?.[key]||'';}
    };
  });
  document.querySelectorAll('[data-category-slot]').forEach(select=>select.onchange=async()=>{
    const key=select.dataset.categorySlot,target=Number(select.value);
    const order=(preferences.categoryOrder||defaultCategoryOrder).filter(item=>item!==key);
    order.splice(Math.max(0,Math.min(target,order.length)),0,key);
    const status=document.querySelector('#preferences-state');select.disabled=true;status.textContent='正在保存…';
    try{applyPreferences(await call('set-preferences',{categoryOrder:order}));render();status.textContent='已更新圆盘位置';}
    catch(e){applyPersonalization();status.textContent='保存失败';toast(e.message,true);}
    finally{select.disabled=false;}
  });
  document.querySelector('#reset-categories').onclick=async event=>{
    const button=event.currentTarget,status=document.querySelector('#preferences-state');button.disabled=true;status.textContent='正在保存…';
    try{applyPreferences(await call('set-preferences',{categoryLabels:{...defaultCategoryLabels},categoryOrder:[...defaultCategoryOrder]}));render();status.textContent='已恢复默认分类';}
    catch(e){status.textContent='保存失败';toast(e.message,true);}
    finally{button.disabled=false;}
  };
  document.querySelectorAll('[data-shortcut]').forEach(button => button.onclick = () => {
    if (recordingShortcut === button) { stopRecordingShortcut(); return; }
    stopRecordingShortcut();
    recordingShortcut = button;
    button.classList.add('is-recording');
    button.textContent = '请按下组合键…';
    window.addEventListener('keydown', onShortcutKeydown, true);
  });
  document.querySelector('#reset-shortcuts').onclick=async event=>{
    const button=event.currentTarget,status=document.querySelector('#preferences-state');button.disabled=true;status.textContent='正在保存…';
    try{applyPreferences(await call('set-preferences',{shortcuts:{...defaultShortcuts}}));status.textContent='已恢复默认快捷键';}
    catch(e){applyPersonalization();status.textContent='保存失败';toast(e.message,true);}
    finally{button.disabled=false;}
  };
  document.querySelectorAll('.settings-nav a').forEach(link=>link.onclick=event=>{event.preventDefault();showSettingsSection(link.getAttribute('href').slice(1));});
  showSettingsSection('settings-appearance');
  document.querySelector('#try-ball').onclick=()=>call('background').catch(e=>toast(e.message,true));
  document.querySelector('#settings-help').onclick=()=>openHelpCenter('保存');
  document.querySelectorAll('[data-accent]').forEach(button=>button.onclick=async()=>{
    const controls=[...document.querySelectorAll('[data-accent]')];controls.forEach(el=>el.disabled=true);
    const state=document.querySelector('#preferences-state');state.textContent='正在保存…';
    try{applyPreferences(await call('set-preferences',{accent:button.dataset.accent}));render();state.textContent='已保存';}
    catch(error){state.textContent='保存失败';toast(error.message,true);}
    finally{controls.forEach(el=>el.disabled=false);}
  });
  document.addEventListener('keydown', event => {
    if(document.body.classList.contains('help-open'))return;
    if (event.key !== 'Escape' || document.querySelector('#modal')?.open || recordingShortcut) return;
    const topMenu = document.querySelector('#topbar-menu');
    if (topMenu && !topMenu.hidden) {
      event.preventDefault();
      topMenu.hidden = true;
      document.querySelectorAll('.split-caret[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      return;
    }
    if (document.body.classList.contains('settings-open')) {
      event.preventDefault();
      leaveSettings().catch(e => toast(e.message, true));
    } else if (document.body.classList.contains('is-floating')) {
      event.preventDefault();
      call('background').catch(e => toast(e.message, true));
    }
  });
});

function showSettingsSection(id) {
  const section=document.getElementById(id);
  if(!section?.classList.contains('settings-section'))return;
  stopRecordingShortcut();
  document.querySelectorAll('#settings-page .settings-section').forEach(el=>el.hidden=el!==section);
  document.querySelectorAll('.settings-nav a').forEach(link=>{
    const selected=link.getAttribute('href')==='#'+id;
    if(selected){link.setAttribute('aria-current','page');document.querySelector('#settings-title').textContent=link.textContent;}
    else link.removeAttribute('aria-current');
  });
  document.querySelector('.settings-content').scrollTo({top:0});
}
