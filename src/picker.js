const $ = selector => document.querySelector(selector);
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
let currentAccent = 'violet', currentTheme = 'system';
function applyAppearance(accent = currentAccent, themeMode = currentTheme) {
  currentAccent = accent || 'violet'; currentTheme = themeMode || 'system';
  const dark = currentTheme === 'dark' || (currentTheme !== 'light' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const palette = (dark ? darkAccentPalettes : accentPalettes)[currentAccent] || (dark ? darkAccentPalettes : accentPalettes).violet;
  ['--accent', '--accent-hover', '--soft', '--focus', '--accent-border', '--accent-track'].forEach((prop, i) => document.documentElement.style.setProperty(prop, palette[i]));
}
systemDark.addEventListener('change',()=>{if(currentTheme==='system')applyAppearance();});
const labels = { main: '主文件', data: '配套数据', images: '插图素材', references: '参考来源', versions: '历史版本' };
const icons = {
  main: '<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/>',
  data: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 4v16M4 15h16"/>',
  images: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 6-5 4 4 3-3 5 4"/>',
  references: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4zM12 5v15"/>',
  versions: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2"/>',
  upload: '<path d="M5 16v5h14v-5M12 3v13m-5-8 5-5 5 5"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.main}</svg>`;
let sectors = [{ key: 'data', angle: -90 }, { key: 'images', angle: 0 }, { key: 'references', angle: 90 }, { key: 'versions', angle: 180 }];
const counts = { main: 0, data: 0, images: 0, references: 0, versions: 0 };
let paths = [], busy = false, locked = false, hasContext = false, closeTimer, flashTimer;
const point = (radius, angle) => { const rad = angle * Math.PI / 180; return [220 + radius * Math.cos(rad), 220 + radius * Math.sin(rad)]; };
function sectorPath(start, end) {
  const p = [point(204, start), point(204, end), point(105, end), point(105, start)];
  return `M${p[0]} A204 204 0 0 1 ${p[1]} L${p[2]} A105 105 0 0 0 ${p[3]} Z`;
}
function baseName(value) { return String(value).split(/[/\\]/).pop() || String(value); }
function shortReason(reason) {
  if (!reason) return '没有可放入的文件';
  if (/文件夹/.test(reason)) return '圆心只能放单个文件';
  if (/ENOENT|找不到|no such file|无法读取|不是文件/i.test(reason)) return '找不到该文件';
  if (/上限/.test(reason)) return '已达 2000 个文件上限';
  if (/重复/.test(reason)) return '这些文件已在项目中';
  return '无法放入这份材料';
}
function renderWheel() {
  $('#wheel').innerHTML = sectors.map(({ key, angle }) => {
    const [x, y] = point(155, angle), count = counts[key] || 0;
    return `<g><path class="sector ${key}" d="${sectorPath(angle - 44, angle + 44)}" data-relation="${key}" role="button" tabindex="0" aria-label="放入${labels[key]}，已有${count}个文件"/><g transform="translate(${x - 12},${y - 30})" class="sector-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg></g><text class="sector-label" x="${x}" y="${y + 18}">${labels[key]}</text>${count ? `<text class="sector-sub" x="${x}" y="${y + 41}">${count} 个</text>` : ''}</g>`;
  }).join('');
  renderCenter();
}
function renderCenter() {
  const name = $('#main-name');
  name.classList.remove('flash', 'error');
  $('#main-icon').innerHTML = icon(paths.length ? 'main' : 'upload');
  if (busy) { name.textContent = '正在放入…'; return; }
  if (!paths.length) { name.textContent = '拖入文件'; return; }
  name.textContent = paths.length === 1 ? baseName(paths[0]) : `${paths.length} 个文件`;
  // Native tooltips would pop over the wheel because it opens under the cursor.
  $('#main-drop').setAttribute('aria-label', `放入圆心作为主文件：${paths.map(baseName).join('、')}`);
}
function flash(message, error = false) {
  clearTimeout(flashTimer);
  const name = $('#main-name');
  name.textContent = message;
  name.classList.add('flash');
  name.classList.toggle('error', error);
  flashTimer = setTimeout(renderCenter, error ? 1800 : 900);
}
function setBusy(value) {
  busy = value;
  $('#main-drop').disabled = value;
  document.querySelectorAll('.sector').forEach(sector => sector.classList.toggle('busy', value));
  renderCenter();
}
async function assign(relation) {
  if (busy || locked) return;
  if (!paths.length) {
    setBusy(true);
    try {
      const picked = await window.filePicker.invoke('pick', { relation });
      busy = false;
      $('#main-drop').disabled = false;
      document.querySelectorAll('.sector').forEach(sector => sector.classList.remove('busy'));
      if (!picked.ok) { renderWheel(); flash(picked.error || '选择失败，请重试', true); return; }
      const chosen = Array.isArray(picked.value) ? picked.value : [];
      if (!chosen.length) { renderCenter(); return; }
      paths = chosen;
    } catch (error) {
      busy = false;
      $('#main-drop').disabled = false;
      renderWheel();
      flash(error.message || '选择失败，请重试', true);
      return;
    }
  }
  setBusy(true);
  try {
    const result = await window.filePicker.invoke('assign', { relation, paths });
    busy = false;
    $('#main-drop').disabled = false;
    document.querySelectorAll('.sector').forEach(sector => sector.classList.remove('busy'));
    if (!result.ok) { renderWheel(); flash(result.error || '放入失败，请重试', true); return; }
    const value = result.value || {};
    Object.assign(counts, value.counts || {});
    renderWheel();
    const rejected = value.rejected && value.rejected[0];
    const message = value.added ? `已放入${labels[relation]} · ${value.added} 个文件`
      : value.duplicates && value.duplicates.length ? '这些文件已在项目中'
      : rejected ? shortReason(rejected.reason)
      : '没有可放入的文件';
    flash(message, !value.added);
    if (!value.added) return;
    // Lock the wheel while it fades out so the same file cannot be placed twice.
    locked = true;
    paths = [];
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => window.filePicker.invoke('cancel'), 700);
  } catch (error) {
    busy = false;
    $('#main-drop').disabled = false;
    renderWheel();
    flash(error.message || '放入失败，请重试', true);
  }
}
function clearDrag() { document.querySelectorAll('.drag-over').forEach(element => element.classList.remove('drag-over')); }
document.addEventListener('dragover', event => {
  event.preventDefault();
  clearDrag();
  const target = event.target.closest('[data-relation]');
  if (target && !busy) { target.classList.add('drag-over'); event.dataTransfer.dropEffect = 'copy'; }
  else event.dataTransfer.dropEffect = 'none';
});
document.addEventListener('dragleave', event => { if (!event.relatedTarget) clearDrag(); });
document.addEventListener('drop', event => {
  event.preventDefault();
  clearDrag();
  if (busy || locked) return;
  const relation = event.target.closest('[data-relation]')?.dataset.relation;
  if (!relation) { flash('请拖到圆心或对应扇区', true); return; }
  const dropped = window.filePicker.pathsForFiles(Array.from(event.dataTransfer.files));
  if (!dropped.length) { flash('请拖入本地文件或文件夹', true); return; }
  if (relation === 'main' && dropped.length > 1) { flash('圆心一次只放一个主文件', true); return; }
  paths = dropped;
  assign(relation);
});
$('#wheel').onclick = event => {
  const relation = event.target.closest('[data-relation]')?.dataset.relation;
  if (relation) assign(relation);
};
$('#wheel').onkeydown = event => {
  if (!['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  const relation = event.target.dataset.relation;
  if (relation) assign(relation);
};
$('#main-drop').onclick = () => assign('main');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); window.filePicker.invoke('cancel'); }
});
document.addEventListener('contextmenu', event => {
  event.preventDefault();
  window.filePicker.invoke('cancel');
});
function applyContext(context) {
  applyAppearance(context?.accent, context?.themeMode);
  if (context?.categoryLabels) Object.assign(labels, context.categoryLabels);
  if (Array.isArray(context?.categoryOrder) && context.categoryOrder.length === 4) {
    const angles = [-90, 0, 90, 180];
    sectors = context.categoryOrder.map((key,index)=>({key,angle:angles[index]}));
  }
}
window.filePicker.onContext(context => {
  hasContext = true;
  clearTimeout(closeTimer);
  clearTimeout(flashTimer);
  applyContext(context);
  paths = Array.isArray(context?.paths) ? context.paths.filter(Boolean) : [];
  Object.assign(counts, context?.counts || {});
  busy = false;
  locked = false;
  $('#main-drop').disabled = false;
  renderWheel();
});
window.filePicker.invoke('ready').then(result => {
  if (!result.ok || hasContext) return;
  const context = result.value || {};
  if (context.accent) applyAccent(context.accent);
  paths = Array.isArray(context.paths) ? context.paths : [];
  Object.assign(counts, context.counts || {});
  locked = false;
  renderWheel();
});
