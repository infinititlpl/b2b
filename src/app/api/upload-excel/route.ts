import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { readJsonData, writeJsonData } from "@/lib/github";
import { qualifyAndGradeLead } from "../../../../scripts/qualifier.js";

// ---------------------------------------------------------------------------
// Column header matching — maps raw spreadsheet headers → internal field names
// ---------------------------------------------------------------------------
const COLUMN_MAP: Record<string, string[]> = {
  companyName: ["company", "company name", "firm", "organisation", "organization", "name", "business name", "unit name"],
  phone: ["phone", "mobile", "tel", "telephone", "contact no", "contact number", "ph", "mob"],
  email: ["email", "e-mail", "mail", "email id"],
  contactPerson: ["contact person", "contact name", "person", "manager", "owner", "proprietor", "director", "md", "ceo"],
  products: ["product", "products", "service", "services", "business", "description", "product description", "items", "goods"],
  address: ["address", "location", "place", "office address", "registered address", "factory address"],
  industryType: ["industry", "industry type", "sector", "type", "category"],
  countriesServed: ["country", "countries", "export", "exim", "export markets", "countries served", "markets"],
  regionId: ["region", "cluster", "area", "midc", "zone", "district"],
};

// Region name → regionId mapping
const REGION_NAME_MAP: Record<string, string> = {
  taloja: "taloja",
  "midc taloja": "taloja",
  "navi mumbai": "navi_mumbai",
  "ttc": "navi_mumbai",
  rabale: "navi_mumbai",
  mahape: "navi_mumbai",
  dombivli: "mmr_other",
  thane: "mmr_other",
  ambernath: "mmr_other",
  pune: "pune",
  chakan: "pune",
  kurkumbh: "pune",
};

function matchColumnHeader(header: string): string | null {
  const normalized = header.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  for (const [field, patterns] of Object.entries(COLUMN_MAP)) {
    if (patterns.some((p) => normalized === p || normalized.includes(p) || p.includes(normalized))) {
      return field;
    }
  }
  return null;
}

function normalizeRegionId(raw: string): string {
  const lower = (raw || "").toLowerCase().trim();
  return REGION_NAME_MAP[lower] || "taloja";
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["xlsx", "xls", "csv"].includes(ext || "")) {
      return NextResponse.json(
        { success: false, error: "Only .xlsx, .xls, and .csv files are supported" },
        { status: 400 }
      );
    }

    // Read file buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Parse with SheetJS
    const workbook = XLSX.read(buffer, { type: "buffer", cellText: true, cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    // Convert to array of objects with header row
    const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, {
      defval: "",
      raw: false,
    });

    if (rawRows.length === 0) {
      return NextResponse.json({ success: false, error: "The uploaded file appears to be empty" }, { status: 400 });
    }

    // Build column mapping from first row's keys
    const headerKeys = Object.keys(rawRows[0]);
    const fieldMapping: Record<string, string> = {};
    for (const key of headerKeys) {
      const mapped = matchColumnHeader(key);
      if (mapped) fieldMapping[key] = mapped;
    }

    // Load existing leads for dedup
    let existingLeads: any[] = [];
    try {
      existingLeads = await readJsonData<any[]>("data/leads.json");
    } catch (e) {
      existingLeads = [];
    }

    const existingCompanyNames = new Set(
      existingLeads.map((l) => (l.companyName || "").toLowerCase().trim())
    );

    const newLeadsAdded: any[] = [];
    const duplicatesSkipped: string[] = [];
    const unmappedColumns = headerKeys.filter((k) => !fieldMapping[k]);

    for (const row of rawRows) {
      // Build raw company object from mapped columns
      const raw: Record<string, any> = {
        sourceName: `Excel Upload: ${file.name}`,
        regionId: "taloja",
      };

      for (const [excelCol, field] of Object.entries(fieldMapping)) {
        const value = String(row[excelCol] || "").trim();
        if (value) raw[field] = value;
      }

      // Normalize region
      if (raw.regionId && typeof raw.regionId === "string") {
        raw.regionId = normalizeRegionId(raw.regionId);
      }

      // Collect unmapped columns into notes
      const notesParts: string[] = [];
      for (const col of unmappedColumns) {
        const value = String(row[col] || "").trim();
        if (value) notesParts.push(`${col}: ${value}`);
      }
      if (notesParts.length > 0) {
        raw.verification = notesParts.join(" | ");
      }

      if (!raw.companyName) continue;

      const normName = (raw.companyName as string).toLowerCase().trim();
      if (existingCompanyNames.has(normName)) {
        duplicatesSkipped.push(raw.companyName as string);
        continue;
      }

      const qualified = qualifyAndGradeLead(raw);
      if (qualified) {
        const nextNumber = existingLeads.length + 1;
        qualified.leadId = `LEAD-${new Date().getFullYear()}-${String(nextNumber).padStart(3, "0")}`;
        existingLeads.push(qualified);
        newLeadsAdded.push(qualified);
        existingCompanyNames.add(normName);
      }
    }

    // Save updated leads
    await writeJsonData("data/leads.json", existingLeads);

    return NextResponse.json({
      success: true,
      newLeadsCount: newLeadsAdded.length,
      duplicatesSkipped: duplicatesSkipped.length,
      totalLeads: existingLeads.length,
      allLeads: existingLeads,
      detectedColumns: fieldMapping,
      unmappedColumns,
    });
  } catch (error: any) {
    console.error("Excel Upload API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to parse uploaded file" },
      { status: 500 }
    );
  }
}
