const samples = {
  remotion: { title: 'Receta de fotogramas de Remotion Skills', ticks: [-5,0,9,18,30], values: [0,0,0.5,1,1], detail: 'Receta oficial de interpolate y clamp probada con Remotion 4.0.550. Gráfico de los resultados; no es un video renderizado.' },
  motioncanvas: { title: 'Curva cúbica Motion Canvas', ticks: [0,.25,.5,.75,1], values: [0,.0625,.5,.9375,1], detail: 'Muestras verificadas con easeInOutCubic de @motion-canvas/core 3.17.2. No se probó el editor ni el render de video.' },
  manim: { title: 'Curva smootherstep de Manim', ticks: [-.25,0,.25,.5,.75,1,1.25], values: [0,0,.103515625,.5,.896484375,1,1], detail: 'Función original de Manim v0.22.1 verificada por separado en Python. No se pudo renderizar una escena: falta manimpango compatible y Pango/Cairo de desarrollo.' }
};

const svgNS = 'http://www.w3.org/2000/svg';
export function mount(id, root) {
  const key = id.toLowerCase().replaceAll('-', '').replaceAll('_', '');
  const info = samples[key === 'remotionskills' ? 'remotion' : key];
  if (!info) throw new Error('Demo de medios desconocida');
  const caption = document.createElement('p');
  caption.textContent = info.detail;
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 143');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', info.title);
  svg.style.cssText = 'width:100%;max-width:440px;display:block;color:#cf9957';
  const el = (tag, attrs) => { const n = document.createElementNS(svgNS,tag); for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,v); svg.append(n); return n; };
  el('path',{d:'M24 16V107H302M24 62H302',fill:'none',stroke:'currentColor','stroke-opacity':'.4'});
  const min = info.ticks.at(0), span = info.ticks.at(-1) - min;
  const points = info.values.map((v,i) => [24+(info.ticks[i]-min)*278,107-v*91]);
  el('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'currentColor','stroke-width':'2'});
  points.forEach(([cx,cy],i) => {
    el('circle',{cx,cy,r:'3.3',fill:'currentColor'});
    const align = i===0 ? 'start' : i===points.length-1 ? 'end' : 'middle';
    const t = el('text',{x:cx,y:'128',fill:'currentColor','text-anchor':align,'font-family':'system-ui','font-size':'11'});
    t.textContent = info.ticks[i];
  });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && svg.animate) svg.animate([{opacity:.25},{opacity:1}],{duration:260});
  root.append(svg,caption);
  return () => { svg.remove(); caption.remove(); };
}
