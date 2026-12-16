
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applySuccession,previewSuccession,isRetiredCharacter} from '../campaigns/characterSuccession.js';
const thresholds=[0,300,900,2700,6500,14000];
const rules={thresholds,getLevel:xp=>thresholds.filter(t=>t<=xp).length};
const fixture=()=>({id:'c',systemId:'dnd5e2024',sessions:[{id:'47',allocations:[{characterId:'a',total:400}]}],characters:[{id:'a',name:'Mar',player:'Ana',xp:9283.16,className:'Druida',portrait:'old',metadata:{sourceCharacterId:'a-sheet'}},{id:'b',name:'Risco',player:'Otro',xp:2700}]});
const data={fromId:'a',toId:'c0',eventId:'handoff-1',name:'Lirio',className:'Bardo',expectedXp:9283.16,now:'2026-12-16T05:33:00Z',mode:'exact'};
test('hereda PX completos sin mover historia, retrato ni ficha del anterior',()=>{
 const before=fixture();const after=applySuccession(before,data,rules);
 assert.deepEqual(after.sessions,before.sessions);assert.equal(after.characters[0].xp,9283.16);
 assert.equal(isRetiredCharacter(after.characters[0]),true);assert.equal(isRetiredCharacter(before.characters[0]),false);
 const dest=after.characters.at(-1);assert.equal(dest.xp,9283.16);assert.equal(dest.player,'Ana');assert.equal(dest.metadata.sourceCharacterId,undefined);assert.equal(dest.className,'Bardo');
 assert.equal(dest.metadata.xpSuccession.incoming.id,after.characters[0].metadata.xpSuccession.outgoing.id);
 assert.deepEqual(after.characters[1],before.characters[1]);
});
test('permite el mismo nivel sin heredar el avance del nivel',()=>{
 assert.equal(previewSuccession(fixture(),'a','level',rules).inherited,6500);
 assert.equal(applySuccession(fixture(),{...data,mode:'level'},rules).characters.at(-1).xp,6500);
});
test('bloquea doble traspaso, destinos duplicados y cambios de PX tras la vista previa',()=>{
 const c=fixture();const n=applySuccession(c,data,rules);
 assert.throws(()=>applySuccession(n,{...data,toId:'c1',name:'Flor'},rules),/activo/);
 assert.throws(()=>applySuccession(c,{...data,name:' risco '},rules),/existe/);
 assert.throws(()=>applySuccession(c,{...data,expectedXp:9100},rules),/cambiaron/);
 assert.throws(()=>applySuccession({...c,systemId:'cyberpunkRed'},data,rules),/D&D/);
});
test('un sucesor puede hacer su propio relevo, sin reactivar los anteriores',()=>{
 const n=applySuccession(fixture(),data,rules);
 const final=applySuccession(n,{...data,fromId:'c0',toId:'d0',eventId:'handoff-2',name:'Iris'},rules);
 assert.equal(final.characters.filter(c=>c.player==='Ana'&&!isRetiredCharacter(c)).length,1);
 assert.equal(final.characters.at(-1).xp,9283.16);
});
