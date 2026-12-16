const {
  getBearerToken,
  readBody,
  sendError,
  sendJson,
  supabaseFetch,
  verifyUnlockToken,
} = require("../../_supabase");
const { normalizeCharacterPayload, PayloadValidationError } = require("../payloads.cjs");

async function requireUnlocked(req, campaignId) {
  const [campaign] = await supabaseFetch(`/campaigns?id=eq.${encodeURIComponent(campaignId)}&select=id,password_hash,access_version`);
  if (!campaign) {
    const error = new Error("Campaign not found");
    error.statusCode = 404;
    throw error;
  }
  if (campaign.password_hash && !verifyUnlockToken(campaignId, getBearerToken(req), campaign.access_version)) {
    const error = new Error("Campaign unlock required");
    error.statusCode = 401;
    throw error;
  }
}

function ordinaryCharacterMetadata(raw) {
  const metadata = {...(raw || {})};
  delete metadata.xpSuccession;
  delete metadata.rosterStatus;
  return metadata;
}

async function getCharacterRecord(campaignId, characterId) {
  const [record] = await supabaseFetch(`/characters?id=eq.${encodeURIComponent(characterId)}&campaign_id=eq.${encodeURIComponent(campaignId)}&select=metadata,updated_at`);
  return record;
}

const editableCharacter = (campaignId, characterId) => "/characters?id=eq." + encodeURIComponent(characterId) + "&campaign_id=eq." + encodeURIComponent(campaignId) + "&metadata-%3ExpSuccession-%3E%3Eoutgoing=is.null";
const revisionFilter = row => row ? (row.updated_at ? "&updated_at=eq." + encodeURIComponent(row.updated_at) : "&updated_at=is.null") : "";

async function setRosterStatus(res, campaignId, body) {
  const { id, rosterStatus } = body;
  if (typeof id !== "string" || !id.trim() || !["active", "dead", "unavailable"].includes(rosterStatus)) {
    return sendJson(res, 400, {error: "Elige un personaje y un estado válido."});
  }
  const current = await getCharacterRecord(campaignId, id);
  if (!current) return sendJson(res, 404, {error: "No se encontró ese personaje en la campaña."});
  if (current.metadata?.xpSuccession?.outgoing) return sendJson(res, 409, {error: "Un personaje retirado por relevo no se puede reincorporar aquí."});
  const metadata = { ...current.metadata };
  if (rosterStatus === "active") delete metadata.rosterStatus;
  else metadata.rosterStatus = rosterStatus;
  const [character] = await supabaseFetch(editableCharacter(campaignId, id) + revisionFilter(current) + "&select=id,metadata", {
    method: "PATCH",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({ metadata, updated_at: new Date().toISOString() }),
  });
  if (!character) return sendJson(res, 409, {error: "La ficha cambió. Recarga la campaña e inténtalo de nuevo."});
  return sendJson(res, 200, { character });
}

module.exports = async function handler(req, res) {
  const { id } = req.query;
  try {
    await requireUnlocked(req, id);

    if (req.method === "POST") {
      const body = await readBody(req);
      const payload = normalizeCharacterPayload(body);
      const [character] = await supabaseFetch("/characters?select=*", {
        method: "POST",
        headers: { prefer: "return=representation" },
        body: JSON.stringify({
          campaign_id: id,
          name: payload.name,
          player: payload.player,
          class_name: payload.className,
          xp: payload.xp,
          color: payload.color || "#b97a45",
          portrait: payload.portrait,
          notes: payload.notes,
          metadata: ordinaryCharacterMetadata(payload.metadata),
        }),
      });
      return sendJson(res, 201, { character });
    }

    if (req.method === "PATCH") {
      const body = await readBody(req);
      if (Object.hasOwn(body, "rosterStatus")) return await setRosterStatus(res, id, body);
      const payload = normalizeCharacterPayload({ ...body, id: body.id }, { requireId: true });
      let record;
      const patch = {
        name: payload.name,
        player: payload.player,
        class_name: payload.className,
        xp: payload.xp,
        color: payload.color || "#b97a45",
        portrait: payload.portrait,
        updated_at: new Date().toISOString(),
      };
      if (body.notes !== undefined) patch.notes = payload.notes || {};
      if (body.metadata !== undefined) {
        record = await getCharacterRecord(id, payload.id);
        const current = record?.metadata;
        if (current?.xpSuccession?.outgoing) return sendJson(res,409,{error:"Ese personaje está retirado."});
        patch.metadata = {
          ...ordinaryCharacterMetadata(payload.metadata),
          ...(current?.xpSuccession ? {xpSuccession:current.xpSuccession} : {}),
          ...(current?.rosterStatus ? {rosterStatus:current.rosterStatus} : {}),
        };
      }
      const [character] = await supabaseFetch(editableCharacter(id, payload.id) + revisionFilter(record) + "&select=*", {
        method: "PATCH",
        headers: { prefer: "return=representation" },
        body: JSON.stringify(patch),
      });
      if (!character) return sendJson(res,409,{error:"El personaje no está disponible para editar."});
      return sendJson(res, 200, { character });
    }

    if (req.method === "DELETE") {
      const body = await readBody(req);
      const current = (await getCharacterRecord(id, body.id))?.metadata;
      if (["dead", "unavailable"].includes(current?.rosterStatus)) return sendJson(res, 409, {error: "La ficha está fuera de la lista activa y su historial se conserva."});
      if (current?.xpSuccession) return sendJson(res,409,{error:"Ese personaje tiene un relevo en su historial y no se puede eliminar."});
      await supabaseFetch(`/characters?id=eq.${encodeURIComponent(body.id)}&campaign_id=eq.${encodeURIComponent(id)}&metadata-%3E%3ExpSuccession=is.null&metadata-%3E%3ErosterStatus=is.null`, {
        method: "DELETE",
      });
      return sendJson(res, 200, { ok: true });
    }

    res.setHeader("allow", "POST, PATCH, DELETE");
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    const isPayloadValidationError = error && (
      error.name === "PayloadValidationError"
      || (typeof PayloadValidationError === "function" && error instanceof PayloadValidationError)
    );
    if (isPayloadValidationError) {
      console.error("[campaign_store_invalid_payload]", {
        route: req.url,
        method: req.method,
        campaignId: id,
        field: error.field,
        reason: error.reason,
        receivedKeys: Object.keys(await readBody(req).catch(() => ({}))).slice(0, 20),
      });
      return sendJson(res, 400, {
        error: "campaign_store_invalid_payload",
        field: error.field,
        reason: error.reason,
      });
    }
    return sendError(res, error);
  }
};
