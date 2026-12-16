const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const { normalizeCharacterPayload } = require('../api/campaigns/payloads.cjs');
const {
  buildSessionWebhookPayload,
  buildProgressBar,
  getLevelProgress,
  getXpProgressDetails,
  prepareSessionWebhookMessage,
  sendSessionDiscordNotification,
} = require('../api/campaigns/discord.cjs');
const { characterSnapshots } = require('../api/campaigns/[id]/session-notification.js');

function loadHandlerWithStub(relativePath, stub) {
  const modulePath = path.resolve(__dirname, relativePath);
  const original = require.cache[modulePath];
  delete require.cache[modulePath];
  const Module = require('module');
  const originalLoad = Module._load;
  const payloadsStub = {
    normalizeCharacterPayload: require('../api/campaigns/payloads.cjs').normalizeCharacterPayload,
    normalizeSessionPayload: require('../api/campaigns/payloads.cjs').normalizeSessionPayload,
    PayloadValidationError: require('../api/campaigns/payloads.cjs').PayloadValidationError,
  };
  Module._load = function(request, parent, isMain) {
    if (request === '../../_supabase' || request === '../../_supabase.js') {
      return stub;
    }
    if (request === '../payloads.cjs' || request === '../payloads') {
      return payloadsStub;
    }
    return originalLoad.apply(this, arguments);
  };
  const handler = require(modulePath);
  Module._load = originalLoad;
  if (original) require.cache[modulePath] = original;
  return handler;
}

test('normaliza personajes modernos con xp cero y retrato de ImageStore', () => {
  const payload = normalizeCharacterPayload({
    name: 'Katlego Mbatha',
    player: 'Mansotaco',
    className: 'Corpo',
    xp: 0,
    portrait: 'image-store://portraits/katlego',
  });

  assert.equal(payload.name, 'Katlego Mbatha');
  assert.equal(payload.player, 'Mansotaco');
  assert.equal(payload.className, 'Corpo');
  assert.equal(payload.xp, 0);
  assert.equal(payload.portrait, 'image-store://portraits/katlego');
  assert.deepEqual(payload.imageIds, []);
  assert.deepEqual(payload.linkIds, []);
  assert.deepEqual(payload.relatedIds, []);
});

test('acepta personajes heredados con role, pp e image', () => {
  const payload = normalizeCharacterPayload({
    id: 'old-1',
    name: 'Aldo',
    player: 'Mina',
    role: 'Explorador',
    pp: 15,
    image: 'https://cdn.example.com/old.png',
  });

  assert.equal(payload.className, 'Explorador');
  assert.equal(payload.xp, 15);
  assert.equal(payload.portrait, 'https://cdn.example.com/old.png');
});

test('la ruta de personajes usa POST para crear y PATCH para editar', async () => {
  const calls = [];
  const stubSupabase = {
    getBearerToken: () => 'token',
    readBody: async (req) => req.body,
    sendError: (_res, error) => ({ error }),
    sendJson: (res, statusCode, body) => {
      res.statusCode = statusCode;
      res.body = body;
    },
    supabaseFetch: async (...args) => {
      calls.push(args);
      return [{}];
    },
    verifyUnlockToken: () => true,
  };

  const handler = loadHandlerWithStub('../api/campaigns/[id]/characters.js', stubSupabase);

  const createRes = { setHeader() {}, end() {} };
  await handler({ method: 'POST', query: { id: 'camp-1' }, body: { name: 'Katlego', className: 'Corpo', xp: 0 } }, createRes);
  const createCall = calls.find(call => call[1]?.method);
  assert.ok(createCall);
  assert.equal(createCall[1].method, 'POST');
  assert.equal(createRes.statusCode, 201);

  const editRes = { setHeader() {}, end() {} };
  await handler({ method: 'PATCH', query: { id: 'camp-1' }, body: { id: 'char-1', name: 'Katlego', className: 'Corpo', xp: 0 } }, editRes);
  const editCall = calls.findLast(call => call[1]?.method);
  assert.ok(editCall);
  assert.equal(editCall[1].method, 'PATCH');
  assert.equal(editRes.statusCode, 200);
});

test('la ruta de sesiones usa POST para crear y PATCH para editar', async () => {
  const calls = [];
  const stubSupabase = {
    getBearerToken: () => 'token',
    readBody: async (req) => req.body,
    sendError: (_res, error) => ({ error }),
    sendJson: (res, statusCode, body) => {
      res.statusCode = statusCode;
      res.body = body;
    },
    supabaseFetch: async (...args) => {
      calls.push(args);
      return [{}];
    },
    verifyUnlockToken: () => true,
  };

  const handler = loadHandlerWithStub('../api/campaigns/[id]/sessions.js', stubSupabase);

  const createRes = { setHeader() {}, end() {} };
  await handler({ method: 'POST', query: { id: 'camp-1' }, body: { number: 1, name: 'Sesión 1', allocations: [] } }, createRes);
  const createSessionCall = calls.find(call => call[1]?.method);
  assert.ok(createSessionCall);
  assert.equal(createSessionCall[1].method, 'POST');
  assert.equal(createRes.statusCode, 201);

  const editRes = { setHeader() {}, end() {} };
  await handler({ method: 'PATCH', query: { id: 'camp-1' }, body: { id: 'session-1', number: 2, name: 'Sesión 2', allocations: [] } }, editRes);
  const editSessionCall = calls.findLast(call => call[1]?.method);
  assert.ok(editSessionCall);
  assert.equal(editSessionCall[1].method, 'PATCH');
  assert.equal(editRes.statusCode, 200);
});

test('crea un aviso de Discord con resumen de sesión y progreso de cada personaje', () => {
  const payload = buildSessionWebhookPayload({
    campaign: { id: 'campaign-7', name: 'La Costa Perdida', color: '#713b87', system_id: 'dnd5e2024' },
    session: { number: 7, name: 'La torre sumergida', date: '2026-10-03', total_awarded: 700 },
    characters: [
      { name: 'Lyra', className: 'Barda', player: 'Ana', color: '#b97a45', portrait: 'https://cdn.example.com/lyra.png', awarded: 350, previousXp: 600, totalXp: 950, currentLevel: 2 },
      { name: 'Borin', awarded: 350, previousXp: 1000, totalXp: 1350, currentLevel: 3 },
    ],
  });

  assert.equal(payload.allowed_mentions.parse.length, 0);
  assert.match(payload.embeds[0].title, /Sesión #7/);
  assert.match(payload.embeds[0].description, /La Costa Perdida/);
  assert.ok(payload.embeds[0].description.includes('[Abrir campaña](https://compendio-d20-travesias.vercel.app/campaigns/la-costa-perdida--campaign-7)'));
  assert.match(payload.embeds[0].fields[2].value, /700 PX/);
  assert.equal(payload.embeds.length, 3);
  assert.match(payload.embeds[1].title, /SUBE A NIVEL 3/);
  assert.match(payload.embeds[1].description, /Barda.*Jugador: Ana/);
  assert.match(payload.embeds[1].description, /▰▰▰▰▰▰▰▰▰▰/);
  assert.equal(payload.embeds[1].thumbnail.url, 'https://cdn.example.com/lyra.png');
  assert.match(payload.embeds[2].title, /Nivel 3/);
  assert.match(payload.embeds[2].description, /1\.350 \/ 2\.700 PX/);
  assert.match(payload.embeds[2].description, /1\.350 PX.*nivel 4/);
});

test('el enlace de Discord usa la campaña exacta y no incorpora parámetros o destinos externos', () => {
  const id = '683fff16-f3a7-4342-9fc5-370e8ae48d93';
  const campaign = { id, name: 'La Tumba de la Aniquilación', password_hash: 'test-hash', token: 'test-token', url: 'https://example.invalid' };
  const { embeds } = buildSessionWebhookPayload({ campaign });
  const expected = 'https://compendio-d20-travesias.vercel.app/campaigns/la-tumba-de-la-aniquilacion--' + id;
  assert.ok(embeds[0].description.includes('[Abrir campaña](' + expected + ')'));
  assert.doesNotMatch(embeds[0].description, /test-hash|test-token|example.invalid/);
  assert.doesNotMatch(buildSessionWebhookPayload({ campaign: { id: 'x?token=y', name: 'Prueba' } }).embeds[0].description, /Abrir campaña/);
});

test('calcula el aviso de subida y lo que falta para el siguiente nivel', () => {
  assert.deepEqual(getLevelProgress({ previousXp: 850, totalXp: 925 }), {
    canLevelUp: true,
    eligibleLevel: 3,
    text: '🆙 Tiene experiencia suficiente para subir a **nivel 3**.',
  });
  const progress = getLevelProgress({ previousXp: 925, totalXp: 1200, currentLevel: 3 });
  assert.equal(progress.canLevelUp, false);
  assert.equal(progress.nextLevel, 4);
  assert.equal(progress.remaining, 1500);
});

test('dibuja una barra proporcional entre el nivel actual y el siguiente', () => {
  const progress = getXpProgressDetails({ previousXp: 6000, totalXp: 6390, currentLevel: 4 });
  assert.equal(progress.nextLevel, 5);
  assert.equal(progress.remaining, 110);
  assert.equal(Math.round(progress.percent), 97);
  assert.equal(buildProgressBar(progress.percent), '▰▰▰▰▰▰▰▰▰▱');
});

test('convierte retratos guardados como datos en adjuntos de Discord', () => {
  const tinyPng = Buffer.from('portrait').toString('base64');
  const message = prepareSessionWebhookMessage({
    session: { number: 2, name: 'Retratos', date: '2026-10-03', totalAwarded: 300 },
    characters: [{ name: 'Lyra', portrait: `data:image/png;base64,${tinyPng}`, awarded: 300, previousXp: 0, totalXp: 300 }],
  });
  assert.equal(message.attachments.length, 1);
  assert.equal(message.attachments[0].filename, 'personaje-1.png');
  assert.equal(message.payload.embeds[1].thumbnail.url, 'attachment://personaje-1.png');
});

test('envía el aviso por webhook sin permitir menciones de Discord', async () => {
  let request;
  const result = await sendSessionDiscordNotification({
    session: { number: 1, name: '@everyone', date: '2026-10-03', totalAwarded: 300 },
    characters: [{ name: '@here', awarded: 300, previousXp: 0, totalXp: 300 }],
  }, {
    webhookUrl: 'https://discord.com/api/webhooks/test/token',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 204 };
    },
  });

  assert.equal(result.sent, true);
  assert.equal(request.url, 'https://discord.com/api/webhooks/test/token');
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.allowed_mentions, { parse: [] });
  assert.doesNotMatch(body.embeds[0].title, /@everyone/);
  assert.doesNotMatch(body.embeds[1].title, /@here/);
});

test('reconstruye los totales de la última sesión sin volver a aplicar experiencia', () => {
  const snapshots = characterSnapshots({
    allocations: [{ characterId: 'char-1', characterName: 'Lyra', total: 350 }],
  }, [{
    id: 'char-1',
    name: 'Lyra',
    player: 'Ana',
    class_name: 'Barda',
    portrait: 'https://cdn.example.com/lyra.png',
    color: '#b97a45',
    xp: 950,
    metadata: { characterDocument: { builder: { level: 2 } } },
  }]);

  assert.deepEqual(snapshots, [{
    characterId: 'char-1',
    name: 'Lyra',
    player: 'Ana',
    className: 'Barda',
    portrait: 'https://cdn.example.com/lyra.png',
    color: '#b97a45',
    awarded: 350,
    previousXp: 600,
    totalXp: 950,
    currentLevel: 2,
  }]);
});

const cap='f1111111-1111-4111-8111-111111111111';
const characterId='f2222222-2222-4222-8222-222222222222';
const operationId='f3333333-3333-4333-8333-333333333333';
const input={fromId:characterId,requestId:operationId,name:'Bruma',className:'Bardo',mode:'exact',expectedXp:9283.16};

test('el relevo compartido exige desbloqueo antes de llamar la base',async()=>{
  let writes=0;
  const handler=loadHandlerWithStub('../api/campaigns/[id]/succession.js',{
    getBearerToken:()=>'', verifyUnlockToken:()=>false, readBody:async()=>input,
    supabaseFetch:async(path)=>{if(path.startsWith('/rpc'))writes++;return [{id:cap,system_id:'dnd5e2024',password_hash:'protected',access_version:3}]},
    sendJson:(res,status,body)=>Object.assign(res,{status,body}),
  });
  const res={};await handler({query:{id:cap},method:'POST'},res);
  assert.equal(res.status,401);assert.equal(writes,0);
});

test('el relevo valida datos y manda una sola operación autenticada y transaccional',async()=>{
  const requests=[];
  const handler=loadHandlerWithStub('../api/campaigns/[id]/succession.js',{
    getBearerToken:()=> 'token',verifyUnlockToken:(id,token,version)=>id===cap&&token==='token'&&version===3,readBody:async req=>req.body,
    supabaseFetch:async(path,opts)=>{ if(path.startsWith('/rpc')){requests.push([path,JSON.parse(opts.body)]);return {inheritedXp:9283.16};}return [{id:cap,system_id:'dnd5e2024',password_hash:'protected',access_version:3}]},
    sendJson:(res,status,body)=>Object.assign(res,{status,body}),
  });
  const invalid={};await handler({query:{id:cap},method:'POST',body:{...input,expectedXp:-12}},invalid);
  assert.equal(invalid.status,400);assert.equal(requests.length,0);
  const ok={};await handler({query:{id:cap},method:'POST',body:input},ok);
  assert.equal(ok.status,200);assert.equal(requests.length,1);
  assert.equal(requests[0][0],'/rpc/d20_releve_character');
  assert.deepEqual(requests[0][1],{p_campaign:cap,p_source:characterId,p_access_version:3,p_expected_xp:9283.16,p_name:'Bruma',p_class_name:'Bardo',p_mode:'exact',p_request_id:operationId});
});

test('el relevo guarda retrato y color sin tocar XP, y un reintento no pisa una apariencia editada',async()=>{
  let mode='write';
  const patches=[];
  const calls=[];
  const dest='f4444444-4444-4444-8444-444444444444';
  const portrait='data:image/jpeg;base64,/9j/AQID';
  const handler=loadHandlerWithStub('../api/campaigns/[id]/succession.js',{
    getBearerToken:()=> 'token',verifyUnlockToken:()=>true,readBody:async req=>req.body,
    supabaseFetch:async(path,opts)=>{
      calls.push(path);
      if(path.startsWith('/campaigns'))return [{id:cap,system_id:'dnd5e2024',password_hash:'protected',access_version:3}];
      if(path.startsWith('/rpc'))return {id:operationId,toId:dest,inheritedXp:9283.16};
      if(opts?.method==='PATCH'){
        patches.push(JSON.parse(opts.body));
        assert.match(decodeURIComponent(path), /portrait=eq\.&metadata->xpSuccession->>outgoing=is.null/);
        return mode==='write'?[{id:dest}]:[];
      }
      return [{color:'#aa4300',portrait:mode==='same'?portrait:'different-portrait'}];
    },
    sendJson:(res,status,body)=>Object.assign(res,{status,body}),
  });
  const save = async (over={})=>{let res={};await handler({query:{id:cap},method:'POST',body:{...input,color:'#aa4300',portrait,...over}},res);return res};
  assert.equal((await save()).body.appearanceSaved,true);
  assert.deepEqual(Object.keys(patches[0]).sort(),['color','portrait','updated_at']);
  mode='same';assert.equal((await save()).body.appearanceSaved,true);
  mode='edited';assert.equal((await save()).body.appearanceSaved,false);
  const before=calls.filter(p=>p.startsWith('/rpc')).length;
  assert.equal((await save({portrait:'data:image/svg+xml;base64,AAAA'})).status,400);
  assert.equal(calls.filter(p=>p.startsWith('/rpc')).length,before);
});

test('estado de ficha se guarda separado de identidad y PX; reactivar conserva el historial', async () => {
  let row = {id:'pc-1', xp:9283.16, name:'Mar', updated_at:'2026-12-16T06:00:00+00:00', metadata:{xpSuccession:{incoming:{id:'relevo-1'}}, other:'keep'}};
  let writeCount = 0;
  const stub = {
    getBearerToken: req => req.token, verifyUnlockToken: (_id, token) => token === 'DM',
    readBody: async req => req.body,
    sendError: (_res, error) => { throw error; },
    sendJson: (res, status, body) => Object.assign(res,{status,body}),
    supabaseFetch: async (url, options) => {
      if (url.startsWith('/campaigns?')) return [{password_hash:'hash',access_version:1}];
      assert.match(url,/campaign_id=eq.camp-1/);
      if (!options) return [row];
      writeCount++;
      assert.equal(options.method,'PATCH');
      assert.match(url,/updated_at=eq\.2026/);
      const patch = JSON.parse(options.body);
      assert.deepEqual(Object.keys(patch).sort(), ['metadata','updated_at']);
      row = {...row,...patch};
      return [row];
    }
  };
  const handler = loadHandlerWithStub('../api/campaigns/[id]/characters.js',stub);
  const request = async (status,token='DM') => {
    const res = {};
    await handler({method:'PATCH',query:{id:'camp-1'},token,body:{id:'pc-1',rosterStatus:status,xp:0,name:'Otro'}},res);
    return res;
  };
  await assert.rejects(request('dead','invalid'),{statusCode:401});
  assert.equal((await request('archived')).status,400);
  for(const status of ['dead','unavailable','active']){
    assert.equal((await request(status)).status,200);
    assert.equal(row.metadata.rosterStatus,status==='active'?undefined:status);
    assert.equal(row.metadata.xpSuccession.incoming.id,'relevo-1');
    assert.equal(row.metadata.other,'keep');
    assert.equal(row.name,'Mar');
    assert.equal(row.xp,9283.16);
  }
  row.metadata.xpSuccession.outgoing = {id:'relevo-2'};
  assert.equal((await request('active')).status,409);
  assert.equal(writeCount,3);
});

test('una pestaña desactualizada no puede asignar PX nuevos a personajes inactivos', async () => {
  for (const rosterStatus of ['dead','unavailable']) {
    const stub = {
      getBearerToken: () => 'DM', verifyUnlockToken: () => true,
      readBody: async req => req.body, sendError: (_res,error) => {throw error;},
      sendJson: (res,status,body) => Object.assign(res,{status,body}),
      supabaseFetch: async (url, options) => {
        assert.equal(options,undefined);
        if(url.startsWith('/campaigns?')) return [{password_hash:'hash'}];
        assert.match(url,/select=id,metadata/);
        return [{id:'pc-1',metadata:{rosterStatus}}];
      }
    };
    const handler=loadHandlerWithStub('../api/campaigns/[id]/sessions.js',stub);
    const res={};
    await handler({method:'POST',query:{id:'camp-1'},body:{number:48,date:'2026-12-16',name:'Ensayo',allocations:[{characterId:'pc-1',characterName:'Mar',total:50}],totalAwarded:50}},res);
    assert.equal(res.status,409);
    assert.match(res.body.error,/ya no está activo/);
  }
});
