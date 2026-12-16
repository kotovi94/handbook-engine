
/* Visual enhancement only: no data, no pointer capture, no perpetual animation. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');
const selectors = '[data-atlas-pointer], .home-action-card, .campaign-card';
let frame = 0, active = null, coords;
function reset() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (!active) return;
  active.style.removeProperty('--atlas-x');
  active.style.removeProperty('--atlas-y');
  active = null;
}
document.addEventListener('pointermove', (event) => {
  if (!pointer.matches || reduce.matches || event.pointerType === 'touch') return;
  const target = event.target.closest?.(selectors);
  if (target !== active) { reset(); active = target; }
  if (!active) return;
  coords = [event.clientX, event.clientY];
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!active?.isConnected) return reset();
    const box = active.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return;
    active.style.setProperty('--atlas-x', `${((coords[0] - box.left) / box.width * 100).toFixed(1)}%`);
    active.style.setProperty('--atlas-y', `${((coords[1] - box.top) / box.height * 100).toFixed(1)}%`);
  });
}, { passive: true });
document.documentElement.addEventListener('pointerleave', reset);
window.addEventListener('pagehide', reset);
reduce.addEventListener('change', reset);
pointer.addEventListener('change', reset);

const seen = new WeakSet(), playing = new Set();
let motion;
const animateEntry = async (art) => {
  if (reduce.matches || seen.has(art)) return;
  seen.add(art);
  try {
    motion ||= import('./vendor/motion-mini.mjs');
    const { animate } = await motion;
    if (reduce.matches || !art.isConnected || art.getClientRects().length === 0) return;
    const effect = animate(art, {
      opacity: [.48, 1, 1],
      transform: ['translateY(15px) scale(.94)', 'translateY(-2px) scale(1.008)', 'translateY(0px) scale(1)'],
    }, { duration:.96, ease: 'easeOut' });
    playing.add(effect);
    Promise.resolve(effect).then(() => playing.delete(effect), () => playing.delete(effect));
  } catch { /* Art is visible even without the optional effect. */ }
};
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting || reduce.matches) continue;
    observer.unobserve(entry.target);
    animateEntry(entry.target);
  }
}, { threshold: .16 });
const watched = new WeakSet();
const entrySelector = '[data-atlas-entry]';
function watch(art) {
  if (watched.has(art)) return;
  watched.add(art);
  observer.observe(art);
}
function watchWithin(root) {
  if (root.matches?.(entrySelector)) watch(root);
  root.querySelectorAll?.(entrySelector).forEach(watch);
}
watchWithin(document);
const handbook = document.getElementById('app');
if (handbook) new MutationObserver((records) => {
  for (const record of records) for (const node of record.addedNodes) watchWithin(node);
}).observe(handbook, { childList:true,subtree:true });
reduce.addEventListener('change', () => {
  if (reduce.matches) {
    for (const effect of playing) effect.cancel();
    playing.clear();
  }
});
