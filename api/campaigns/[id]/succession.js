
const { getBearerToken, readBody, sendJson, supabaseFetch, verifyUnlockToken } = require("../../_supabase");
const uuid = value => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const defaultColor = "#526f65";
function parseAppearance(body) {
  if (body.portrait === undefined && body.color === undefined) return {};
  const color = body.color ?? defaultColor;
  const portrait = body.portrait ?? "";
  if (typeof color !== "string" || !/^#[a-f0-9]{6}$/i.test(color) || typeof portrait !== "string" || portrait.length > 530000) return null;
  const prefix = "data:image/jpeg;base64,";
  if (portrait && (!portrait.startsWith(prefix) || !/^\/9j\/[a-z0-9+/]+={0,2}$/i.test(portrait.slice(prefix.length)))) return null;
  return {color:color.toLowerCase(),portrait};
}
async function attachAppearance(campaignId, event, appearance) {
  if (!Object.keys(appearance).length || (appearance.color === defaultColor && !appearance.portrait)) return true;
  if (!uuid(event?.toId) || !uuid(event?.id)) throw Error("Succession result missing identity");
  const path = `/characters?id=eq.${event.toId}&campaign_id=eq.${campaignId}&metadata-%3ExpSuccession-%3Eincoming-%3E%3Eid=eq.${event.id}`;
  const [updated] = await supabaseFetch(path+`&color=eq.${encodeURIComponent(defaultColor)}&portrait=eq.&metadata-%3ExpSuccession-%3E%3Eoutgoing=is.null&select=id`,{
    method:"PATCH",headers:{prefer:"return=representation"},body:JSON.stringify({...appearance,updated_at:new Date().toISOString()})
  });
  if (updated) return true;
  const [saved] = await supabaseFetch(path+"&select=color,portrait");
  return saved?.color === appearance.color && saved?.portrait === appearance.portrait;
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return sendJson(res, 405, {error:"Método no permitido."});
  }
  const id = req.query?.id;
  if (!uuid(id)) return sendJson(res, 400, {error:"Campaña no válida."});
  try {
    const [campaign] = await supabaseFetch(`/campaigns?id=eq.${id}&select=id,system_id,password_hash,access_version`);
    if (!campaign) return sendJson(res,404,{error:"Campaña no encontrada."});
    if (!campaign.password_hash) return sendJson(res,403,{error:"Protege la campaña con contraseña para usar el relevo."});
    if (!verifyUnlockToken(id,getBearerToken(req),campaign.access_version)) return sendJson(res,401,{error:"Desbloquea la campaña antes de confirmar el relevo."});
    if (campaign.system_id !== "dnd5e2024") return sendJson(res,400,{error:"El relevo solo está disponible en D&D."});
    const b=await readBody(req);
    const name=typeof b?.name==="string" ? b.name.trim() : "";
    const className=typeof b?.className==="string" ? b.className.trim() : "";
    if(!uuid(b?.fromId)||!uuid(b?.requestId)||!name||name.length>60||className.length>40||
      !["exact","level"].includes(b?.mode)||typeof b?.expectedXp!=="number"||!Number.isFinite(b.expectedXp)||b.expectedXp<0) {
      return sendJson(res,400,{error:"Revisa el nombre y los datos del relevo."});
    }
    const appearance = parseAppearance(b);
    if (!appearance) return sendJson(res,400,{error:"Revisa el color y el retrato antes de confirmar."});
    const event = await supabaseFetch("/rpc/d20_releve_character",{
      method:"POST",body:JSON.stringify({
        p_campaign:id,p_source:b.fromId,p_access_version:campaign.access_version,p_expected_xp:b.expectedXp,
        p_name:name,p_class_name:className,p_mode:b.mode,p_request_id:b.requestId
      })
    });
    let appearanceSaved = false;
    try { appearanceSaved = await attachAppearance(id,event,appearance); }
    catch (error) { console.error("[succession_appearance_pending]", Number(error.statusCode)||500); }
    return sendJson(res,200,{
      event, appearanceSaved,
      ...(!appearanceSaved ? {message:"El relevo y los PX ya se guardaron. Reintenta la apariencia o cierra y edita la ficha nueva."} : {}),
    });
  } catch(error) {
    const status = Number(error.statusCode);
    if (error instanceof SyntaxError) return sendJson(res,400,{error:"Datos de relevo no válidos."});
    if ([400,403,404,409].includes(status) && /^PT(400|403|404|409)$/.test(error.details?.code || "")) {
      return sendJson(res,status,{error:error.message});
    }
    console.error("[campaign_succession_failed]", status || 500, error.details?.code || "");
    return sendJson(res,503,{error:"No se pudo confirmar el relevo. Revisa la lista antes de intentar otra vez."});
  }
};
