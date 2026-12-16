const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const atlas = document.querySelector('.atlas-chart');

function revealAtlas() {
  if (!atlas || reducedMotion.matches || !atlas.getClientRects().length) return;
  const run = async () => {
    if (reducedMotion.matches || !atlas.getClientRects().length) return;
    try {
      const { animate } = await import('./vendor/motion-mini.mjs');
      if (reducedMotion.matches || !atlas.getClientRects().length) return;
      const animation = animate(atlas,
        { opacity: [0.72, 1], transform: ['translateY(7px)', 'translateY(0)'] },
        { duration: 0.45, ease: 'easeOut' });
      reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) animation.cancel();
      }, { once: true });
    } catch { /* La ilustración estática no depende de la animación. */ }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1600 });
  else window.setTimeout(run, 80);
}

if (document.readyState === 'complete') revealAtlas();
else window.addEventListener('load', revealAtlas, { once: true });

