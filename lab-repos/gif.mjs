import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.mjs';

export function mount(id, root) {
  if (id !== 'gifenc') throw Error('Muestra desconocida');
  const button = document.createElement('button');
  const info = document.createElement('p');
  const image = document.createElement('img');
  const download = document.createElement('a');
  button.type='button';button.textContent='Generar GIF de prueba';
  info.className='hint';info.setAttribute('role','status');
  info.textContent='Ejemplo de un d20 en movimiento. No usa ni exporta datos de tu tablero.';
  image.width=360;image.height=150;image.alt='GIF generado: un marcador d20 recorre una línea con tres puntos.';image.hidden=true;
  download.textContent='Descargar resultado';download.download='laboratorio-d20.gif';download.hidden=true;
  root.replaceChildren(button,info,image,download);
  let live=true,url='';
  button.onclick = () => {
    button.disabled=true;info.textContent='Codificando en este navegador…';
    requestAnimationFrame(() => {
      if(!live)return;
      try{
        const canvas=document.createElement('canvas');const w=canvas.width=360,h=canvas.height=150,g=canvas.getContext('2d');
        const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const count=reduced?1:9;
        const encode=GIFEncoder();
        function draw(progress){
          g.fillStyle='#102624';g.fillRect(0,0,w,h);
          g.strokeStyle='#457168';g.lineWidth=2;g.beginPath();g.moveTo(38,90);g.lineTo(322,90);g.stroke();
          for(const x of [42,180,318]){g.strokeStyle='#e5af74';g.beginPath();g.arc(x,90,6,0,Math.PI*2);g.stroke();}
          const x=42+276*progress;
          g.fillStyle='#f1ba7e';g.beginPath();g.moveTo(x,25);g.lineTo(x+23,43);g.lineTo(x+14,69);g.lineTo(x-14,69);g.lineTo(x-23,43);g.closePath();g.fill();
          g.fillStyle='#162b29';g.font='bold 14px sans-serif';g.textAlign='center';g.fillText('20',x,53);
          g.fillStyle='#fff1d4';g.font='bold 11px sans-serif';g.fillText('MUESTRA GIFENC · D20 TRAVESÍAS',180,128);
          return g.getImageData(0,0,w,h).data;
        }
        const palette=quantize(draw(0.5),64);
        for(let i=0;i<count;i++){
          const pixels=draw(count===1?1:i/(count-1));
          encode.writeFrame(applyPalette(pixels,palette),w,h,{...(i===0?{palette,repeat:count===1?-1:0}:{}),delay:i===count-1?700:100});
        }
        encode.finish();const bytes=encode.bytes();
        if(url)URL.revokeObjectURL(url);
        url=URL.createObjectURL(new Blob([bytes],{type:'image/gif'}));
        image.src=url;download.href=url;image.hidden=false;download.hidden=false;
        info.textContent=`${count} ${count===1?'fotograma':'fotogramas'} · ${(bytes.length/1024).toFixed(1)} KB · GIF generado localmente`;
      }catch{
        info.textContent='No se pudo generar la muestra en este navegador.';
      }finally{button.disabled=false;}
    });
  };
  return () => {live=false;if(url)URL.revokeObjectURL(url);};
}
