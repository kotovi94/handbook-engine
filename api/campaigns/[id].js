const {
  createRecoveryCode,
  getBearerToken,
  hashPassword,
  readBody,
  sendError,
  sendJson,
  signUnlockToken,
  supabaseFetch,
  verifyUnlockToken,
} = require("../_supabase");

function mapCampaign(row, unlocked, latestSessionNumber = 0) {
  return {
    id: row.id,
    name: row.name,
    dm: row.dm || "",
    systemId: row.system_id,
    system: row.system_name,
    description: row.description || "",
    theme: row.theme || "parchment",
    font: row.font || "classic",
    appearance: row.appearance || "light",
    layout: row.layout || "balanced",
    color: row.color || "#9b4e35",
    banner: row.banner || "",
    passwordHash: row.protected ? "protected" : "",
    recoveryConfigured: unlocked && Boolean(row.recovery_configured),
    characters: [],
    sessions: [],
    sessionCount: row.session_count || 0,
    latestSessionNumber: Number(row.latest_session_number || latestSessionNumber || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCharacter(row) {
  return {
    id: row.id,
    name: row.name,
    player: row.player || "",
    className: row.class_name || row.role || "",
    xp: Number(row.xp ?? row.pp ?? 0),
    color: row.color || "#b97a45",
    portrait: row.portrait || row.image || "",
    notes: row.notes || {},
    metadata: row.metadata || {},
  };
}

function isPublicCharacter(row) {
  const visibility = row.metadata?.visibility;
  if (visibility) return visibility.audience === "players" && visibility.state === "revealed";
  return row.metadata?.kind !== "npc";
}

function mapPublicCharacter(row) {
  const rosterStatus = row.metadata?.rosterStatus;
  return {
    id: row.id, name: row.name, player: row.player || "",
    className: row.class_name || "", xp: Number(row.xp || 0),
    color: row.color || "#b97a45", portrait: row.portrait || "",
    rosterStatus: ["dead", "unavailable"].includes(rosterStatus) ? rosterStatus : "active",
    retired: Boolean(row.metadata?.xpSuccession?.outgoing),
  };
}

function mapSession(row) {
  return {
    id: row.id,
    number: row.number,
    date: row.date,
    name: row.name,
    pools: row.pools || {},
    notes: row.notes || {},
    historical: row.historical,
    allocations: row.allocations || [],
    totalAwarded: Number(row.total_awarded || 0),
    createdAt: row.created_at,
  };
}

function isMissingWorkspaceTable(error) {
  return String(error?.message || "").includes("campaign_workspaces")
    || String(error?.details?.message || "").includes("campaign_workspaces");
}

async function getCampaignWorkspace(campaignId) {
  try {
    const [row] = await supabaseFetch(`/campaign_workspaces?campaign_id=eq.${encodeURIComponent(campaignId)}&select=workspace`);
    return row?.workspace && typeof row.workspace === "object" ? row.workspace : {};
  } catch (error) {
    if (isMissingWorkspaceTable(error)) return {};
    throw error;
  }
}

module.exports = async function handler(req, res) {
  try {
    const { id } = req.query;
    const [summary] = await supabaseFetch(`/campaign_summaries?id=eq.${encodeURIComponent(id)}&select=*`);
    if (!summary) return sendJson(res, 404, { error: "Campaign not found" });
    const unlocked = !summary.protected || verifyUnlockToken(id, getBearerToken(req), summary.access_version);

    if (req.method === "PATCH") {
      if (!unlocked) return sendJson(res, 401, { error: "Campaign unlock required" });
      const body = await readBody(req);
      const password = String(body.password || "");
      if (!body.keepPassword && password && (password.length < 4 || password.length > 80)) {
        return sendJson(res, 400, { error: "Invalid password length" });
      }
      const passwordHash = body.keepPassword ? undefined : (password ? hashPassword(password) : "");
      const recoveryCode = passwordHash ? createRecoveryCode() : "";
      const patch = {
        name: String(body.name || "").trim(),
        dm: String(body.dm || "").trim(),
        system_id: body.systemId || "dnd5e2024",
        system_name: body.system || "D&D 5e 2024",
        description: String(body.description || "").trim(),
        theme: body.theme || "parchment",
        font: body.font || "classic",
        appearance: body.appearance || "light",
        layout: body.layout || "balanced",
        color: body.color || "#9b4e35",
        banner: body.banner || "",
        updated_at: new Date().toISOString(),
      };
      if (passwordHash !== undefined) patch.password_hash = passwordHash;
      if (passwordHash !== undefined) {
        patch.recovery_hash = recoveryCode ? hashPassword(recoveryCode) : "";
        patch.access_version = Number(summary.access_version || 1) + 1;
      }
      await supabaseFetch(`/campaigns?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      const response = { ok: true };
      if (passwordHash) {
        response.recoveryCode = recoveryCode;
        response.token = signUnlockToken(id, patch.access_version);
      }
      return sendJson(res, 200, response);
    }

    if (req.method === "DELETE") {
      if (!unlocked) return sendJson(res, 401, { error: "Campaign unlock required" });
      await supabaseFetch(`/campaigns?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return sendJson(res, 200, { ok: true });
    }

    if (req.method !== "GET") {
      res.setHeader("allow", "GET, PATCH, DELETE");
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Vary", "Authorization");
    const campaignPath = "campaign_id=eq." + encodeURIComponent(id);
    let latestSessionNumber = Number(summary.latest_session_number || 0);
    if (summary.latest_session_number == null) {
      const [latestSession] = await supabaseFetch("/sessions?" + campaignPath + "&select=number&order=number.desc&limit=1");
      latestSessionNumber = latestSession?.number || 0;
    }
    const campaign = mapCampaign(summary, unlocked, latestSessionNumber);
    campaign.summaryOnly = !unlocked;

    if (!unlocked) {
      const [recent, characters] = await Promise.all([
        supabaseFetch("/sessions?" + campaignPath + "&select=number,date,name&order=date.desc,number.desc&limit=4"),
        supabaseFetch("/characters?" + campaignPath + "&select=id,name,player,class_name,xp,color,portrait,metadata&order=created_at.asc"),
      ]);
      // Only the public-facing sheet. Notes, documents and backstage metadata never leave the server.
      campaign.characters = characters.filter(isPublicCharacter).map(mapPublicCharacter);
      campaign.sessions = recent.slice(0, 4).map(({ number, date, name }) => ({ number, date, name }));
      campaign.workspace = {};
      return sendJson(res, 200, { campaign });
    }

    const characters = await supabaseFetch("/characters?" + campaignPath + "&select=*&order=created_at.asc");
    const sessions = await supabaseFetch("/sessions?" + campaignPath + "&select=*&order=date.desc");
    campaign.characters = characters.map(mapCharacter);
    campaign.sessions = sessions.map(mapSession);
    campaign.workspace = await getCampaignWorkspace(id);
    return sendJson(res, 200, { campaign });
  } catch (error) {
    return sendError(res, error);
  }
};
