let summary='',tapRevision=0;
const ball = document.querySelector('#ball');
window.floatingBall.onPanelSide(side => {
  ball.dataset.panelSide = side;
  ball.setAttribute('aria-expanded', String(Boolean(side)));
  ball.setAttribute('aria-label', side ? '收起拖放圆盘' : '展开拖放圆盘');
  updateTitle();
});
function updateTitle(){ball.title=summary+'\n单击'+(ball.dataset.panelSide?'收起':'展开')+'圆盘 · 双击进入工作区 · 右键菜单';}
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
let currentAccent = 'violet', currentTheme = 'system', dragExpands = true;
function applyAppearance(value, themeMode) {
  if(value?.summary){summary=value.summary;updateTitle();}
  if (typeof value?.reduceMotion === 'boolean') document.documentElement.classList.toggle('reduce-motion', value.reduceMotion);
  if (typeof value?.ballDragExpand === 'boolean') {
    dragExpands = value.ballDragExpand;
    if (!dragExpands) clearHover();
  }
  if (value && typeof value === 'object') { currentAccent = value.accent || currentAccent; currentTheme = value.themeMode || currentTheme; }
  else { currentAccent = value || currentAccent; currentTheme = themeMode || currentTheme; }
  const dark = currentTheme === 'dark' || (currentTheme !== 'light' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const palette = (dark ? darkAccentPalettes : accentPalettes)[currentAccent] || (dark ? darkAccentPalettes : accentPalettes).violet;
  ['--accent', '--accent-hover', '--soft', '--focus', '--accent-border', '--accent-track'].forEach((prop, i) => document.documentElement.style.setProperty(prop, palette[i]));
}
systemDark.addEventListener('change',()=>{if(currentTheme==='system')applyAppearance();});
window.floatingBall.onAccent?.(applyAppearance);
window.floatingBall.invoke('ready').then(result => { if (result?.ok) applyAppearance(result.value); });
let gesture = null, rafId = 0, pendingPoint = null;
const point = event => ({ x: event.screenX, y: event.screenY });
function flushMove() {
  rafId = 0;
  if (!gesture || !pendingPoint) return;
  window.floatingBall.sendDrag('ball-drag-move', pendingPoint);
  pendingPoint = null;
}
ball.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  gesture = { id: event.pointerId, start: point(event), moved: false };
  ball.setPointerCapture(event.pointerId);
  window.floatingBall.sendDrag('ball-drag-start', gesture.start);
});
ball.addEventListener('pointermove', event => {
  if (!gesture || event.pointerId !== gesture.id) return;
  const current = point(event);
  if (!gesture.moved && Math.hypot(current.x - gesture.start.x, current.y - gesture.start.y) > 4) gesture.moved = true;
  if (gesture.moved) {
    ball.classList.add('dragging');
    pendingPoint = current;
    if (!rafId) rafId = requestAnimationFrame(flushMove);
  }
});
ball.addEventListener('pointerup', async event => {
  if (!gesture || event.pointerId !== gesture.id) return;
  if (rafId) { cancelAnimationFrame(rafId); flushMove(); }
  const moved = gesture.moved; gesture = null;
  ball.classList.remove('dragging');
  if (ball.hasPointerCapture(event.pointerId)) ball.releasePointerCapture(event.pointerId);
  const revision=++tapRevision;
  await window.floatingBall.invoke('drag-end');
  if(!moved&&revision===tapRevision)await window.floatingBall.invoke('activate');
});
ball.addEventListener('dblclick',event=>{
  event.preventDefault();tapRevision++;window.floatingBall.invoke('workspace');
});
ball.addEventListener('pointercancel', () => {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  pendingPoint = null;
  gesture = null;
  ball.classList.remove('dragging');
  window.floatingBall.invoke('drag-end');
});
ball.addEventListener('contextmenu', event => { event.preventDefault(); window.floatingBall.invoke('menu'); });
ball.addEventListener('keydown', event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); window.floatingBall.invoke('activate'); } });
let expandTimer = null;
const expandDelay = 350;
ball.style.setProperty('--expand-delay', expandDelay + 'ms');
function clearHover() {
  clearTimeout(expandTimer);
  expandTimer = null;
  ball.classList.remove('receiving', 'expanding');
}
ball.addEventListener('dragover', event => {
  event.preventDefault(); event.dataTransfer.dropEffect='copy'; ball.classList.add('receiving');
  if (dragExpands && !expandTimer) {
    ball.classList.add('expanding');
    expandTimer = setTimeout(() => window.floatingBall.invoke('drag-hover'), expandDelay);
  }
});
ball.addEventListener('dragleave', clearHover);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearHover(); });
ball.addEventListener('drop',async event=>{
  event.preventDefault(); clearHover();
  const paths=window.floatingBall.pathsForFiles(event.dataTransfer.files);
  if(paths.length)await window.floatingBall.invoke('drop',paths);
});

window.floatingBall.onWorkspaceFolded(()=>{
  if(localStorage.getItem('seen-workspace-fold'))return;
  localStorage.setItem('seen-workspace-fold','1');
  ball.classList.add('first-fold');
  const dismiss=()=>ball.classList.remove('first-fold');
  ball.addEventListener('pointerdown',dismiss,{once:true});
  setTimeout(dismiss,3000);
});
