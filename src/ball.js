const ball = document.querySelector('#ball');
const accentPalettes = {
  violet: ['#6150a3', '#51418e', '#f0edf7', '#9b8bcb', '#d6d0e4', '#e6e2ef'],
  blue: ['#286681', '#20546b', '#eaf2f6', '#6da3bc', '#c4dbe5', '#dceaf0'],
  green: ['#3d7057', '#305b46', '#edf3ef', '#78ab91', '#c7dcd0', '#ddebe3'],
  graphite: ['#494953', '#35353e', '#ededf0', '#8b8b96', '#d4d4dc', '#e4e4ea']
};
function applyAccent(name) {
  const palette = accentPalettes[name] || accentPalettes.violet;
  ['--accent', '--accent-hover', '--soft', '--focus', '--accent-border', '--accent-track'].forEach((prop, i) => document.documentElement.style.setProperty(prop, palette[i]));
}
window.floatingBall.onAccent?.(applyAccent);
window.floatingBall.invoke('ready').then(result => { if (result?.ok && result.value?.accent) applyAccent(result.value.accent); });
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
  await window.floatingBall.invoke('drag-end');
  if (!moved) await window.floatingBall.invoke('activate');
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
