const repos = [
  ['affectui','AffectUI','flohoeller/affectui','Interfaz','Un estado de agente en pantalla, con un componente React aislado.','graphics'],
  ['motion','Motion','motiondivision/motion','Movimiento','Una tarjeta aparece y se asienta con una animación breve.','motion'],
  ['anime','Anime.js','juliangarnier/anime','Movimiento','Una secuencia escalonada de elementos.','motion'],
  ['remotion','Remotion Skills','remotion-dev/skills','Producción','Una receta de animación por fotogramas, probada con Remotion, no con un reproductor de UI.','media'],
  ['lottie','Lottie-web','airbnb/lottie-web','Gráficos','Una animación JSON reproducida como SVG.','graphics'],
  ['manim','Manim','ManimCommunity/manim','Producción','Una escena de coordenadas y geometría, preparada fuera del navegador.','media'],
  ['motioncanvas','Motion Canvas','motion-canvas/motion-canvas','Producción','Una prueba de escena 2D y su línea de tiempo.','media'],
  ['konva','Konva','konvajs/konva','Gráficos','Un tablero Canvas de prueba con un nodo interactivo.','graphics'],
  ['two','Two.js','jonobr1/two.js','Gráficos','Geometría 2D dibujada en un contenedor SVG.','graphics'],
  ['gifenc','gifenc','mattdesl/gifenc','Exportación','Codifica una animación sintética como GIF directamente en tu navegador.','gif'],
  ['shifty','Shifty','jeremyckahn/shifty','Movimiento','Un valor interpolado entre dos estados.','motion'],
  ['lume','Lume','lume/lume','Gráficos','Registro de una escena y un cubo 3D montados en Chromium. El motor no se distribuye con esta página.','graphics'],
  ['tweenjs','TweenJS','CreateJS/TweenJS','Movimiento','Interpolación de la posición de un marcador.','motion'],
  ['ola','Ola','franciscop/ola','Movimiento','Una aguja sigue un valor objetivo con movimiento suavizado.','motion']
];
const loaders = {
  graphics: () => import('./graphics/index.js'), motion: () => import('./motion.mjs'),
  media: () => import('./media.mjs'), gif: () => import('./gif.mjs')
};
const byId = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let dispose, stamp = 0;
const perRepoStatus = {
  remotion: 'Receta ejecutada en Remotion · sin render de video',
  manim: 'Curva ejecutada en Python · render completo no disponible',
  motioncanvas: 'Easing ejecutado desde Motion Canvas Core · sin render de escena',
  lume: 'Prueba local en Chromium · montaje de escena 3D'
};
async function show(index,{focus=false}={}) {
  const token = ++stamp;
  try { dispose?.(); } catch {}
  dispose = undefined;
  const [id,name,repo,category,summary,group] = repos[index];
  byId('stage-category').textContent = `MUESTRA ${String(index+1).padStart(2,'0')} / ${category.toUpperCase()}`;
  byId('stage-title').textContent = name;
  byId('stage-summary').textContent = summary;
  byId('stage-source').href = 'https://github.com/'+repo;
  const demo = byId('stage-demo');
  const panel = document.createElement('div');
  panel.dataset.repo = id;
  panel.textContent = 'Cargando muestra…';
  demo.replaceChildren(panel);
  byId('stage-status').textContent = '';
  Array.from(byId('repo-list').children).forEach((b,i) => {
    if (i===index) b.setAttribute('aria-current','true');
    else b.removeAttribute('aria-current');
  });
  if (focus && matchMedia('(max-width: 790px)').matches) {
    byId('muestra').scrollIntoView({behavior: reduced() ? 'instant' : 'smooth',block:'start'});
    byId('stage-title').focus({preventScroll:true});
  }
  try {
    const module = await loaders[group]();
    if (token!==stamp) return;
    panel.textContent = '';
    const teardown = await module.mount(id, panel);
    if (token!==stamp) { if(typeof teardown==='function') teardown(); return; }
    dispose = typeof teardown==='function' ? teardown : undefined;
    byId('stage-status').textContent = perRepoStatus[id] || 'Datos ficticios · prueba aislada';
  } catch(error) {
    if(token!==stamp) return;
    console.warn('No se pudo abrir la muestra',id,error);
    panel.textContent='La muestra no se pudo iniciar en este navegador.';
    byId('stage-status').textContent='No se ejecutó; revisa el repositorio original.';
  }
}
repos.forEach(([id,name,,category], i) => {
 const button=document.createElement('button');button.type='button';button.className='repo';button.dataset.repo=id;
 const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');
 const tag=document.createElement('small');tag.textContent=category;
 button.append(number,document.createTextNode(name),tag);
 button.addEventListener('click',()=>show(i,{focus:true}));
 byId('repo-list').append(button);
});
show(0);
