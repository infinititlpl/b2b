/**
 * Lead Grading and MSME Qualification Logic module.
 * Evaluates raw company profile data scraped from public industrial directories.
 */

export function qualifyAndGradeLead(rawCompany) {
  if (!rawCompany || !rawCompany.companyName) return null;

  // 1. Exclude by explicit turnover metadata only. A real directory client such as
  // "Sudarshan Chemical Industries Limited" is still a valid company record even
  // when it may not be an MSME fit.
  const companyNameTrimmed = rawCompany.companyName.trim();

  // Check turnover cap if provided in raw company metadata
  if (rawCompany.estimatedTurnoverINR && rawCompany.estimatedTurnoverINR > 250000000) {
    return null;
  }

  // 2. Determine Contact Status & Grade
  let grade = "Grade C (Unverified)";
  let contactStatus = "Not found";

  const hasPhone = Boolean(rawCompany.phone && rawCompany.phone.trim().length > 3);
  const hasEmail = Boolean(rawCompany.email && rawCompany.email.includes("@"));
  const hasContactPerson = Boolean(rawCompany.contactPerson && rawCompany.contactPerson.trim().length > 2);

  if (hasContactPerson && (hasPhone || hasEmail)) {
    grade = "Grade A (Confirmed)";
    contactStatus = "CONFIRMED ✓";
  } else if (hasPhone) {
    grade = "Grade B (Phone Only)";
    contactStatus = "Phone-only";
  }

  // 3. Format Target Fields
  const phoneDetail = hasPhone ? `Phone: ${rawCompany.phone.trim()}` : "No direct phone";
  const contactPersonText = rawCompany.contactPerson ? rawCompany.contactPerson.trim() : "Company Desk";
  const contactPersonFormatted = `${contactPersonText} (${phoneDetail}${hasEmail ? ` | Email: ${rawCompany.email.trim()}` : ""})`;
  const sourceParts = [
    rawCompany.sourceName || "Directory Target",
    rawCompany.sourceUrl ? `Source: ${rawCompany.sourceUrl}` : "",
    rawCompany.websiteUrl ? `Website: ${rawCompany.websiteUrl}` : "",
    rawCompany.contactPageUrl ? `Contact: ${rawCompany.contactPageUrl}` : "",
    rawCompany.verification ? `Verify: ${rawCompany.verification}` : "",
    `Addr: ${rawCompany.address || "MIDC Estate"}`,
  ].filter(Boolean);

  return {
    leadId: rawCompany.leadId || "", // Will be assigned sequentially by pipeline orchestrator if empty
    contactStatus,
    grade,
    companyName: companyNameTrimmed,
    industryType: rawCompany.industryType || "Manufacturing / Industrial",
    productsOrService: rawCompany.products || rawCompany.productsOrService || "Not listed in source",
    countriesServed: rawCompany.countries || rawCompany.countriesServed || "Active EXIM Potential (Public Directory)",
    contactPersonFormatted,
    notesAndSource: sourceParts.join(" | "),
    dateAdded: rawCompany.dateAdded || new Date().toISOString().split("T")[0],
    regionId: rawCompany.regionId || "taloja"
  };
}
