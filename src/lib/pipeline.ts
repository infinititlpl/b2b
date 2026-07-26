import { readJsonData, writeJsonData } from "@/lib/github";
import { parseCheerioTableSource } from "../../scripts/parsers/cheerioTableParser.js";
import { parseMidcPortalSource } from "../../scripts/parsers/midcPortalParser.js";
import { qualifyAndGradeLead } from "../../scripts/qualifier.js";

export interface Source {
  id: string;
  name: string;
  regionId: string;
  url: string;
  enabled: boolean;
  parserType: string;
  regionalOffice?: string;
  industrialArea?: string;
}

export interface SettingsConfig {
  settings: {
    globalEximOnly: boolean;
    maxTurnoverCapINR: number;
  };
  regions: { id: string; name: string; enabled: boolean }[];
  sources: Source[];
}

export async function runScraperPipeline(customSourceUrl?: string, customRegionId?: string) {
  console.log("🚀 Starting Lead Intelligence Scraper Pipeline...");

  // 1. Read config and existing leads
  let config: SettingsConfig;
  try {
    config = await readJsonData<SettingsConfig>("config/sources.json");
  } catch (e) {
    // No config file found — start with a fully empty config (no default sources)
    config = {
      settings: { globalEximOnly: true, maxTurnoverCapINR: 250000000 },
      regions: [
        { id: "all", name: "Overall Maharashtra", enabled: true },
        { id: "taloja", name: "MIDC Taloja", enabled: true },
        { id: "navi_mumbai", name: "Navi Mumbai (TTC/Rabale/Mahape)", enabled: true },
        { id: "mmr_other", name: "Other MIDCs (Dombivli/Thane/Ambernath)", enabled: true },
        { id: "pune", name: "Pune Cluster (Kurkumbh/Chakan)", enabled: true },
      ],
      sources: [], // No pre-baked sources — user must add their own
    };
  }

  let existingLeads: any[] = [];
  try {
    existingLeads = await readJsonData<any[]>("data/leads.json");
  } catch (e) {
    existingLeads = [];
  }

  const existingCompanyNames = new Set(
    existingLeads.map((l) => (l.companyName || "").toLowerCase().trim())
  );

  let sourcesToProcess: Source[] = [];

  if (customSourceUrl) {
    // If a specific URL was passed directly from UI
    let sourceName = "Custom Web Target";
    try {
      const urlObj = new URL(customSourceUrl);
      sourceName = urlObj.hostname.replace("www.", "");
    } catch (err) {}

    const customSource: Source = {
      id: `custom_${Date.now()}`,
      name: sourceName,
      regionId: customRegionId || "taloja",
      url: customSourceUrl,
      enabled: true,
      parserType: customSourceUrl.includes("cmsportal.midcindia.org") ? "midc_portal" : "cheerio_table",
      regionalOffice: "Panvel",
      industrialArea: "MAHAD INDL. AREA",
    };

    sourcesToProcess = [customSource];

    // Save newly added custom source to config if not already present
    const existsInConfig = config.sources.some((s) => s.url === customSourceUrl);
    if (!existsInConfig) {
      config.sources.push(customSource);
      await writeJsonData("config/sources.json", config);
    }
  } else {
    // Process all enabled sources in config
    sourcesToProcess = (config.sources || []).filter((s) => s.enabled);

    // No sources configured and no custom URL — return early with a clear signal
    if (sourcesToProcess.length === 0) {
      let existingLeadsForCount: any[] = [];
      try {
        existingLeadsForCount = await readJsonData<any[]>("data/leads.json");
      } catch (e) {
        existingLeadsForCount = [];
      }
      return {
        success: true,
        totalLeads: existingLeadsForCount.length,
        newLeadsCount: 0,
        newLeads: [],
        allLeads: existingLeadsForCount,
        message: "no_sources",
      };
    }
  }

  let newQualifiedCount = 0;
  const newLeadsAdded: any[] = [];

  for (const source of sourcesToProcess) {
    console.log(`🔎 Scraping source: ${source.name} (${source.url})...`);
    let rawLeads: any[] = [];

    try {
      rawLeads =
        source.parserType === "midc_portal"
          ? await parseMidcPortalSource(source)
          : await parseCheerioTableSource(source);
    } catch (err: any) {
      console.warn(`[Parser Warning] Failed to parse ${source.url}: ${err.message}`);
    }

    for (const raw of rawLeads) {
      if (!raw.companyName) continue;
      const normName = raw.companyName.toLowerCase().trim();

      if (existingCompanyNames.has(normName)) {
        continue;
      }

      const qualified = qualifyAndGradeLead(raw);
      if (qualified) {
        const nextNumber = existingLeads.length + 1;
        qualified.leadId = `LEAD-${new Date().getFullYear()}-${String(nextNumber).padStart(3, "0")}`;

        existingLeads.push(qualified);
        newLeadsAdded.push(qualified);
        existingCompanyNames.add(normName);
        newQualifiedCount++;
        console.log(`   ✅ New Lead: [${qualified.leadId}] ${qualified.companyName} (${qualified.grade})`);
      }
    }
  }

  // Save updated database
  await writeJsonData("data/leads.json", existingLeads);

  return {
    success: true,
    totalLeads: existingLeads.length,
    newLeadsCount: newQualifiedCount,
    newLeads: newLeadsAdded,
    allLeads: existingLeads,
  };
}
