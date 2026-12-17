const app = document.getElementById('campaign-app');
const scene = app?.querySelector('.campaign-scenery');
const image = scene?.querySelector('img');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
let previousY = -1;
let cover = '';

function paint() {
  frame = 0;
  if (!cover || reduced.matches || app.classList.contains('hidden')) return;
  const y = Math.min(1150, Math.max(0, window.scrollY));
  if (y === previousY) return;
  previousY = y;
  scene.style.setProperty('--campaign-art-shift', `${(-y * .069).toFixed(2)}px`);
  scene.style.setProperty('--campaign-glow-shift', `${(y * .046).toFixed(2)}px`);
}

function schedule() {
  if (!frame && cover && !reduced.matches && !app.classList.contains('hidden')) {
    frame = requestAnimationFrame(paint);
  }
}

function reset() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  previousY = -1;
  scene?.style.removeProperty('--campaign-art-shift');
  scene?.style.removeProperty('--campaign-glow-shift');
}

function imageSource(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  if (/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i.test(value)) return value;
  try {
    const url = new URL(value, location.href);
    return url.protocol === 'https:' || url.origin === location.origin && url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

export function setCampaignScenery(banner) {
  if (!scene || !image) return;
  const next = imageSource(banner);
  if (next !== cover) {
    reset();
    cover = next;
    if (cover) image.src = cover;
    else image.removeAttribute('src');
  }
  scene.hidden = !cover;
  schedule();
}

if (scene && image) {
  image.addEventListener('error', () => {
    if (cover && image.getAttribute('src') === cover && !image.naturalWidth) {
      scene.hidden = true;
    }
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  reduced.addEventListener('change', () => { reset(); schedule(); });
}
