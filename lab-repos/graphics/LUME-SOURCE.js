import 'lume';
export function demo(root){
 const scene=document.createElement('lume-scene');scene.setAttribute('webgl','true');scene.style.cssText='display:block;width:min(300px,100%);height:150px';
 const box=document.createElement('lume-box');box.setAttribute('size','62 62 62');box.setAttribute('align-point','0.5 0.5 0');box.setAttribute('mount-point','0.5 0.5 0.5');box.setAttribute('rotation','35 40 15');box.setAttribute('color','#d7a96f');
 const light=document.createElement('lume-ambient-light');light.setAttribute('intensity','1.6');scene.append(box,light);root.append(scene);
 root.dataset.rendered='lume';return ()=>scene.remove();
}
