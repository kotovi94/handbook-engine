// Keep Discord links on the public production site, not the request host.
const PUBLIC_CAMPAIGN_ORIGIN = "https://compendio-d20-travesias.vercel.app";

function slugifyCampaignName(value) {
  const slug = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
  return slug || "campana";
}

function campaignAppPath(campaign) {
  const id = String(campaign?.id || "");
  if (!/^[a-z0-9][a-z0-9_-]{0,127}$/i.test(id)) return "";
  return "/campaigns/" + slugifyCampaignName(campaign.name) + "--" + id;
}

function publicCampaignUrl(campaign) {
  const path = campaignAppPath(campaign);
  return path ? PUBLIC_CAMPAIGN_ORIGIN + path : "";
}

module.exports = { campaignAppPath, publicCampaignUrl };
