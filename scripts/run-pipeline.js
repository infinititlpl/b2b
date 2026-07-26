import fs from "fs";
import path from "path";
import { parseCheerioTableSource } from "./parsers/cheerioTableParser.js";
import { parseMidcPortalSource } from "./parsers/midcPortalParser.js";
import { qualifyAndGradeLead } from "./qualifier.js";

const ROOT_DIR = process.cwd();
const CONFIG_PATH = path.join(ROOT_DIR, "config", "sources.json");
const LEADS_PATH = path.join(ROOT_DIR, "data", "leads.json");

async function parseSource(source) {
  if (source.parserType === "midc_portal") {
    return parseMidcPortalSource(source);
  }

  return parseCheerioTableSource(source);
}

async function main() {
  console.log("🚀 Starting B2B Lead Intelligence Pipeline...");

  if (!fs.existsSync(CONFIG_PATH)) {
    console.error("❌ config/sources.json not found!");
    process.exit(1);
  }

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  const enabledSources = (config.sources || []).filter((s) => s.enabled);
  console.log(`📋 Found ${enabledSources.length} active directory target(s).`);

  let existingLeads = [];
  if (fs.existsSync(LEADS_PATH)) {
    existingLeads = JSON.parse(fs.readFileSync(LEADS_PATH, "utf8"));
  }

  const existingCompanyNames = new Set(existingLeads.map((l) => (l.companyName || "").toLowerCase().trim()));
  let newQualifiedCount = 0;

  for (const source of enabledSources) {
    console.log(`🔎 Scraping source: ${source.name} (${source.url})...`);
    const rawLeads = await parseSource(source);

    for (const raw of rawLeads) {
      if (!raw.companyName) continue;
      const normName = raw.companyName.toLowerCase().trim();

      if (existingCompanyNames.has(normName)) continue;

      const qualified = qualifyAndGradeLead(raw);
      if (qualified) {
        const nextNumber = existingLeads.length + 1;
        qualified.leadId = `LEAD-${new Date().getFullYear()}-${String(nextNumber).padStart(3, "0")}`;

        existingLeads.push(qualified);
        existingCompanyNames.add(normName);
        newQualifiedCount++;
        console.log(`   ✅ New Lead: [${qualified.leadId}] ${qualified.companyName} (${qualified.grade})`);
      }
    }
  }

  fs.writeFileSync(LEADS_PATH, JSON.stringify(existingLeads, null, 2), "utf8");
  console.log(`💾 Local database updated! Total leads: ${existingLeads.length} (+${newQualifiedCount} new).`);
  console.log("✨ Pipeline execution finished!");
}

main().catch((err) => {
  console.error("❌ Pipeline error:", err);
  process.exit(1);
});
