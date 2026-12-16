import { GIFEncoder, applyPalette, quantize } from './vendor/gifenc.esm.js';

const WIDTH = 832;
const HEIGHT = 496;
const COLORS = {
  background: '#102624', grid: '#24443e', border: '#52766a',
  edge: '#efbc78', node: '#274941', text: '#f6ead4', muted: '#b7cdc2',
};

function clipText(ctx, value, width) {
  if (ctx.measureText(value).width <= width) return value;
  const chars = Array.from(value);
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.length ? chars.join('') + '…' : '';
}

function draw(ctx, nodes, edges, progress) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 24; x < WIDTH; x += 24) { ctx.moveTo(x, 45); ctx.lineTo(x, HEIGHT - 17); }
  for (let y = 48; y < HEIGHT - 16; y += 24) { ctx.moveTo(16, y); ctx.lineTo(WIDTH - 16, y); }
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('D20 Travesías · Tablero de conexiones', 26, 31);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${nodes.size} nodos · ${edges.length} conexiones`, WIDTH - 26, 30);
  ctx.textAlign = 'start';

  ctx.strokeStyle = COLORS.edge;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  for (const { from, to } of edges) {
    const a = nodes.get(from), b = nodes.get(to);
    const x1 = a.x + a.w / 2, y1 = a.y + a.h / 2;
    const x2 = b.x + b.w / 2, y2 = b.y + b.h / 2;
    const dx = Math.max(26, Math.abs(x2 - x1) * 0.42) * (x1 <= x2 ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    // Muestra un tramo creciente de la misma curva, sin mover ningún nodo.
    for (let step = 1; step <= 24; step++) {
      const t = progress * step / 24, u = 1 - t;
      ctx.lineTo(u ** 3 * x1 + 3 * u ** 2 * t * (x1 + dx) + 3 * u * t ** 2 * (x2 - dx) + t ** 3 * x2,
        u ** 3 * y1 + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * y2);
    }
    ctx.stroke();
  }

  if (progress === 1) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const { from, to, label } of edges) {
      if (!label) continue;
      const a = nodes.get(from), b = nodes.get(to);
      const x = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
      const y = (a.y + a.h / 2 + b.y + b.h / 2) / 2 - 8;
      const text = clipText(ctx, label, 130);
      const w = ctx.measureText(text).width;
      ctx.fillStyle = COLORS.background;
      ctx.fillRect(x - w / 2 - 4, y - 11, w + 8, 15);
      ctx.fillStyle = COLORS.text;
      ctx.fillText(text, x, y);
    }
    ctx.textAlign = 'start';
  }

  for (const node of nodes.values()) {
    const { x, y, w, h, title } = node;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(8, w / 3, h / 3));
    ctx.fillStyle = COLORS.node;
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.edge;
    ctx.fillRect(x + 5, y + h / 2 - 3, 3, 6);
    if (title && w > 30 && h > 19) {
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.text;
      ctx.fillText(clipText(ctx, title, w - 19), x + 12, y + h / 2);
      ctx.textBaseline = 'alphabetic';
    }
  }
}

self.onmessage = ({ data }) => {
  try {
    const raw = (data.nodes || []).filter(node => [node.x, node.y, node.w, node.h].every(Number.isFinite) && node.w > 0 && node.h > 0);
    if (!raw.length || raw.length > 60 || (data.edges || []).length > 120) throw new Error('Tamaño de tablero no admitido.');
    const x0 = Math.min(...raw.map(n => n.x)), y0 = Math.min(...raw.map(n => n.y));
    const width = Math.max(...raw.map(n => n.x + n.w)) - x0;
    const height = Math.max(...raw.map(n => n.y + n.h)) - y0;
    const scale = Math.min(1.5, (WIDTH - 64) / width, (HEIGHT - 92) / height);
    const xLeft = (WIDTH - width * scale) / 2;
    const yTop = 52 + (HEIGHT - 74 - height * scale) / 2;
    const nodes = new Map(raw.map(n => [n.key, { x: xLeft + (n.x - x0) * scale, y: yTop + (n.y - y0) * scale, w: n.w * scale, h: n.h * scale, title: n.title || '' }]));
    const edges = (data.edges || []).filter(e => nodes.has(e.from) && nodes.has(e.to));
    const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas no disponible.');
    const encoder = GIFEncoder();
    draw(ctx, nodes, edges, 1);
    const finalPixels = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
    const palette = quantize(finalPixels, 96, { format: 'rgb565' });
    const finalFrame = applyPalette(finalPixels, palette, 'rgb565');
    const frames = data.reduceMotion || !edges.length ? 1 : 9;
    for (let i = 0; i < frames; i++) {
      const isFinal = i === frames - 1;
      if (!isFinal) draw(ctx, nodes, edges, (i + 1) / frames);
      const indices = isFinal ? finalFrame : applyPalette(ctx.getImageData(0, 0, WIDTH, HEIGHT).data, palette, 'rgb565');
      encoder.writeFrame(indices, WIDTH, HEIGHT, { ...(i === 0 ? { palette, repeat: -1 } : {}), delay: isFinal ? 950 : 80 });
    }
    encoder.finish();
    const bytes = encoder.bytes();
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Error al crear el GIF' });
  }
};
