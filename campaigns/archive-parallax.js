const home = document.getElementById('campaigns-home');
const background = home?.querySelector('.archive-background');
if (background) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let lastY = -1;
  function paint() {
    frame = 0;
    if (reducedMotion.matches || home.classList.contains('hidden')) return;
    const y = Math.min(1000, Math.max(0, window.scrollY));
    if (y === lastY) return;
    lastY = y;
    background.style.setProperty('--archive-map-shift', `${-(y * .057).toFixed(2)}px`);
    background.style.setProperty('--archive-light-shift', `${(y * .032).toFixed(2)}px`);
  }
  function schedule() {
    if (!frame && !reducedMotion.matches && !home.classList.contains('hidden')) {
      frame = requestAnimationFrame(paint);
    }
  }
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastY = -1;
      background.style.removeProperty('--archive-map-shift');
      background.style.removeProperty('--archive-light-shift');
    } else schedule();
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  schedule();
}
