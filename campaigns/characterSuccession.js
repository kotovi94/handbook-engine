
/* Local, side-effect-free D&D succession. The caller commits the whole campaign together. */
export const isRetiredCharacter = character => character?.metadata?.xpSuccession?.outgoing != null;

export function previewSuccession(campaign, fromId, mode, progression) {
  if (campaign?.systemId !== 'dnd5e2024') throw new Error('El relevo solo está disponible para campañas de D&D.');
  if (!Array.isArray(campaign.characters)) throw new Error('La campaña no tiene personajes.');
  const source = campaign.characters.find(c => c.id === fromId);
  if (!source || source.kind === 'npc' || isRetiredCharacter(source)) throw new Error('Elige un personaje jugador activo.');
  const xp = Number(source.xp);
  if (!Number.isFinite(xp) || xp < 0) throw new Error('La ficha anterior tiene una cantidad de PX inválida.');
  if (!['exact', 'level'].includes(mode)) throw new Error('Elige una regla de traspaso.');
  const before = Math.round(xp * 100) / 100;
  const level = progression.getLevel(before);
  const inherited = mode === 'exact' ? before : Number(progression.thresholds[level - 1]);
  if (!Number.isFinite(inherited) || inherited < 0 || inherited > before) throw new Error('No se pudo calcular el nivel.');
  return { source, before, inherited, level, mode };
}

export function applySuccession(campaign, data, progression) {
  const p = previewSuccession(campaign, data.fromId, data.mode, progression);
  const name = String(data.name || '').trim();
  if (!name || name.length > 60) throw new Error('Escribe un nombre de hasta 60 caracteres.');
  const key = value => String(value || '').trim().normalize('NFC').toLocaleLowerCase('es');
  if (campaign.characters.some(c => key(c.name) === key(name))) throw new Error('Ya existe un personaje con ese nombre.');
  if (!data.toId || !data.eventId || !data.now || campaign.characters.some(c => c.id === data.toId)) throw new Error('No se pudo crear la nueva ficha.');
  if (p.before !== data.expectedXp) throw new Error('Los PX cambiaron. Revisa la vista previa antes de confirmar.');
  const record = {
    id: data.eventId, date: data.now, mode: p.mode,
    fromId: p.source.id, fromName: p.source.name, toId: data.toId, toName: name,
    originalXp: p.before, inheritedXp: p.inherited, level: p.level,
  };
  const retired = {
    ...p.source, metadata: { ...p.source.metadata, xpSuccession: { ...p.source.metadata?.xpSuccession, outgoing: record } },
  };
  const replacement = {
    id: data.toId, kind:'player', name, player: p.source.player || '',
    className: String(data.className || '').trim().slice(0, 40),
    xp: p.inherited, color:/^#[a-f0-9]{6}$/i.test(data.color || '') ? data.color : '#526f65',
    portrait: typeof data.portrait === 'string' && data.portrait.length <= 530000 && /^data:image\/jpeg;base64,/.test(data.portrait) ? data.portrait : '',
    metadata:{ xpSuccession:{ incoming: record } },
  };
  return { ...campaign, characters: [...campaign.characters.map(c => c.id === p.source.id ? retired : c), replacement] };
}
