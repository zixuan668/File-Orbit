document.querySelector('#settings-page').innerHTML = `
<aside class="settings-nav"><button id="settings-back" class="secondary">← 返回</button><h1>设置</h1><nav aria-label="设置分类"><a href="#settings-appearance">外观</a><a href="#settings-floating">悬浮工具</a><a href="#settings-collection">收集与交付</a><a href="#settings-storage">数据与快捷键</a></nav></aside>
<main class="settings-content"><div class="settings-page-heading"><h2>个性化设置</h2><span id="preferences-state" role="status">自动保存</span></div>
<section id="settings-appearance" class="settings-section"><h2>外观</h2>
<label class="preference-row"><span>工作区视图</span><select data-preference="layout"><option value="orbit">圆盘</option><option value="list">列表</option></select></label>
<label class="preference-row"><span>强调色</span><select data-preference="accent"><option value="violet">紫罗兰</option><option value="blue">湖蓝</option><option value="green">松绿</option><option value="graphite">石墨</option></select></label>
<label class="preference-row"><span>材料列表密度</span><select data-preference="density"><option value="standard">舒适</option><option value="compact">紧凑</option></select></label>
<label class="preference-row"><span>显示版本号与整理人编辑项</span><input type="checkbox" data-preference="showMetadata"></label></section>
<section id="settings-floating" class="settings-section"><h2>悬浮工具</h2>
<label class="preference-row"><span>启动时打开</span><select data-preference="startupMode"><option value="ball">悬浮球</option><option value="floating">悬浮圆盘</option><option value="workspace">工作区</option></select></label>
<label class="preference-row"><span>圆盘大小</span><select data-preference="floatingSize"><option value="small">小</option><option value="medium">中</option><option value="large">大</option></select></label>
<label class="preference-row"><span>圆盘始终置顶</span><input type="checkbox" data-preference="floatingOnTop"></label>
<label class="preference-row"><span>悬浮球不透明度</span><div class="range-setting"><input aria-label="悬浮球不透明度" type="range" min="60" max="100" step="5" data-preference="ballOpacity"><output id="opacity-value">100%</output></div></label>
<button id="try-floating" class="secondary">预览悬浮圆盘</button></section>
<section id="settings-collection" class="settings-section"><h2>收集与交付</h2>
<label class="preference-row"><span>填写说明的时机</span><select data-preference="descriptionMode"><option value="later">先收集，稍后填写</option><option value="each">每次添加后填写</option></select></label>
<label class="preference-row"><span>打包压缩策略</span><select data-preference="compressionMode"><option value="smart">智能加速（图片/音视频/Office 免重复压缩）</option><option value="max">体积优先（全部深度压缩）</option><option value="store">极速仅打包（不压缩）</option></select></label>
<label class="preference-row"><span>新项目默认包含历史版本</span><input type="checkbox" data-preference="defaultIncludeHistory"></label>
<label class="preference-row"><span>当前项目包含历史版本</span><input type="checkbox" id="include-history"></label></section>
<section id="settings-storage" class="settings-section"><h2>数据与快捷键</h2><button id="settings-data" class="secondary">打开草稿文件夹</button><dl class="settings-shortcuts"><dt>放入选中文件</dt><dd>Ctrl + 1 / Ctrl + 7</dd><dt>展开圆盘</dt><dd>Ctrl + Alt + O</dd><dt>保存项目</dt><dd>Ctrl + S</dd><dt>撤销</dt><dd>Ctrl + Z</dd></dl></section>
</main>`;
let settingsReturnMode = 'workspace';
const accentPalettes = {
  violet: ['#6150a3', '#51418e', '#f0edf7', '#9b8bcb', '#d6d0e4', '#e6e2ef'],
  blue: ['#286681', '#20546b', '#eaf2f6', '#6da3bc', '#c4dbe5', '#dceaf0'],
  green: ['#3d7057', '#305b46', '#edf3ef', '#78ab91', '#c7dcd0', '#ddebe3'],
  graphite: ['#494953', '#35353e', '#ededf0', '#8b8b96', '#d4d4dc', '#e4e4ea']
};
const windowIcons = {
  maximize: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>',
  restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="12" height="12" rx="1.5"/><path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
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
    document.querySelector('#settings-page').hidden=true;
    document.body.classList.remove('settings-open');
    updateMaximizeButton(false);
  }
  const settingsBtn = document.querySelector('#settings');
  if (settingsBtn) {
    if (document.body.classList.contains('settings-open')) settingsBtn.setAttribute('aria-current', 'page');
    else settingsBtn.removeAttribute('aria-current');
  }
  const palette = accentPalettes[preferences.accent] || accentPalettes.violet;
  ['--accent','--accent-hover','--soft','--focus','--accent-border','--accent-track'].forEach((name,i)=>document.documentElement.style.setProperty(name,palette[i]));
  document.body.classList.toggle('dense-list',preferences.density==='compact');
  document.body.classList.toggle('show-metadata',preferences.showMetadata===true);
  document.querySelectorAll('[data-preference]').forEach(input=>{
    const value=preferences[input.dataset.preference];
    if(input.type==='checkbox')input.checked=value===true;
    else input.value=input.dataset.preference==='ballOpacity'?Math.round((value??1)*100):value??input.options?.[0]?.value;
  });
  document.querySelector('#opacity-value').textContent=Math.round((preferences.ballOpacity??1)*100)+'%';
}
async function openSettingsPage() {
  if(busy||document.body.classList.contains('settings-open'))return;
  const menu = document.querySelector('#topbar-menu');
  if (menu) menu.hidden = true;
  settingsReturnMode=preferences.windowMode;
  if(settingsReturnMode==='floating')applyPreferences(await call('set-window-mode','workspace'));
  document.querySelector('#settings-page').hidden=false;
  document.body.classList.add('settings-open');applyPersonalization();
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
document.addEventListener('DOMContentLoaded',()=>{
  updateMaximizeButton(false);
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
  document.querySelectorAll('.settings-nav a').forEach(link=>link.onclick=event=>{event.preventDefault();document.querySelector(link.getAttribute('href')).scrollIntoView({block:'start'});});
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || document.querySelector('#modal')?.open) return;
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
