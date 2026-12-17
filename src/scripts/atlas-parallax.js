const root = document.getElementById('app');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
let last = null;

function paint() {
  frame = 0;
  if (reduced.matches || !root) return;
  const px = Math.min(90, Math.max(0, scrollY) * .12).toFixed(2);
  if (px === last) return;
  last = px;
  root.style.setProperty('--atelier-scroll', `${px}px`);
}
function schedule() {
  if (!frame && !reduced.matches) frame = requestAnimationFrame(paint);
}
if (root) {
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);
  reduced.addEventListener('change', () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    root.style.removeProperty('--atelier-scroll');
    schedule();
  });
  schedule();
}
