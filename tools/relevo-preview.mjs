
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=resolve(fileURLToPath(new URL('../',import.meta.url)));
const demo={id:'relevo-lab',name:'Campaña de prueba',systemId:'dnd5e2024',theme:'forest',appearance:'light',characters:[
 {id:'orig-demo',name:'Mar del Alba',xp:9283.16,className:'Clériga',player:'Rafa',color:'#9b683e'},
 {id:'otro-demo',name:'Iria del Bosque',xp:6500,className:'Druida',player:'Otro jugador',color:'#5e836a'}
],sessions:[{id:'sess-47-demo',number:47,name:'Registro de ejemplo',date:'2026-12-11',allocations:[{characterId:'orig-demo',characterName:'Mar del Alba',total:50}],totalAwarded:50,pools:{},notes:{combat:'',roleplay:'Registro ficticio.'}}]};
const route='/campaigns/campana-de-prueba--relevo-lab?relevo-demo=1';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
export function launch(port=8921){
 const server=createServer(async(req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   const u=new URL(req.url,'http://127.0.0.1');
   if(u.pathname==='/'){res.writeHead(302,{Location:route});res.end();return;}
   let p=decodeURIComponent(u.pathname);
   if(p==='/relevo-example.js'){
    res.setHeader('Content-Type',types['.js']);
    res.end('if(localStorage.getItem("d20-travesias-archivo-v2")===null){localStorage.setItem("d20-travesias-archivo-v2",'+JSON.stringify(JSON.stringify({campaigns:[demo]}))+');}');return;
   }
   if(!['/campaigns/','/assets/icons/','/src/scripts/','/src/styles/'].some(x=>p.startsWith(x))||p.split('/').some(x=>x.startsWith('.')))throw Error();
   if(p.startsWith('/campaigns/')&&!extname(p))p='/campaigns/index.html';
   const f=resolve(base,'.'+p);
   if(!f.startsWith(base+sep)||!(await stat(f)).isFile())throw Error();
   let body=await readFile(f);
   if(p==='/campaigns/index.html'){
    body=body.toString('utf8').replace(/^\s*<link[^>]+fonts\.google[^>]+>/gm,'').replace('</head>','<script src="/relevo-example.js"></script></head>');
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'");
   }
   res.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404).end('Solo archivos del laboratorio');}
 });
 return new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',()=>ok(server));});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const s=await launch();console.log('Relevo de personajes · http://127.0.0.1:'+s.address().port+'/');
}
