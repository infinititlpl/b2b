import * as cheerio from "cheerio";
import axios from "axios";

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

const COMPANY_KEYWORDS = [
  "limited",
  "ltd",
  "private limited",
  "pvt ltd",
  "pvt. ltd",
  "llp",
  "industries",
  "industry",
  "chemicals",
  "chemical",
  "pharma",
  "pharmaceutical",
  "engineering",
  "manufacturing",
  "polymers",
  "plastics",
  "metals",
  "alloys",
  "foods",
  "exports",
  "enterprises",
  "corporation",
  "corp",
  "technologies",
  "systems",
  "solutions",
  "automotive",
  "electricals",
  "electronics",
  "packaging",
  "textiles",
  "logistics",
];

const NON_COMPANY_PATTERNS = [
  /^(home|about|contact|contacts?|clients?|customers?|investors?|login|search|menu|help|feedback|grievance)$/i,
  /^(faqs?|sitemap|disclaimer|privacy|terms|recruitment|careers?|tenders?|downloads?)$/i,
  /^(english|मराठी|hindi|view all links|whats new|what's new)$/i,
  /^(departments of midc|industrial areas|country desk|focus sectors|rts act|milaap)$/i,
  /^(million|sezs?|national highways|mahanet program)$/i,
  /%|₹|\b(population|students|gdp|fdi|mw|km|billion|registered msmes)\b/i,
  /^[\d,.\s%-]+$/,
  /^www\./i,
  /\.(gov|nic|org|in|com)$/i,
];

const CONTACT_LINK_HINTS = ["contact", "reach", "location", "office"];

function normalizeText(value = "") {
  return value.replace(/\s+/g, " ").trim();
}

function uniqBy(items, getKey) {
  const seen = new Set();
  return items.filter((item) => {
    const key = getKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isProbablyNavigationOrMetric(name) {
  const cleaned = normalizeText(name);
  if (!cleaned || cleaned.length < 3 || cleaned.length > 120) return true;
  if (NON_COMPANY_PATTERNS.some((pattern) => pattern.test(cleaned))) return true;
  if (!/[a-zA-Z]/.test(cleaned)) return true;
  if ((cleaned.match(/\d/g) || []).length > cleaned.length / 3) return true;
  return false;
}

export function companyConfidenceScore(name, context = "") {
  const cleaned = normalizeText(name);
  if (isProbablyNavigationOrMetric(cleaned)) return 0;

  const lowerName = cleaned.toLowerCase();
  const lowerContext = context.toLowerCase();
  let score = 0;

  if (COMPANY_KEYWORDS.some((keyword) => lowerName.includes(keyword))) score += 60;
  if (/\b(pvt\.?\s*ltd\.?|private limited|ltd\.?|limited|llp|inc\.?|corp\.?)\b/i.test(cleaned)) score += 45;
  if (/^[A-Z][a-zA-Z0-9&.,'() -]+$/.test(cleaned)) score += 15;
  if (cleaned.split(/\s+/).length >= 2) score += 15;
  if (/\b(company|unit|plot|factory|plant|gst|cin|udyam|products?|manufactures?)\b/i.test(lowerContext)) score += 15;
  if (/(mailto:|@|\+91|phone|tel\.?|mobile|address|website)/i.test(lowerContext)) score += 20;
  if (/^(the|and|or|for|with)\b/i.test(cleaned)) score -= 35;

  return Math.max(score, 0);
}

function extractContactDetails(text) {
  const normalized = normalizeText(text);
  const emailMatch = normalized.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneLabelMatch = normalized.match(
    /(?:phone|tel|mobile|call)\s*[:\-]?\s*((?:\+91[-.\s]?)?\d{2,4}(?:[-.\s]?\d{2,4}){2,4})\b/i
  );
  const phoneCandidates = [
    phoneLabelMatch?.[1],
    ...normalized.matchAll(/(?:\+91[-.\s]?)?(?:0[-.\s]?)?[6-9]\d{9}\b/g),
    ...normalized.matchAll(/(?:\+91[-.\s]?)?\d{2,4}(?:[-.\s]?\d{2,4}){2,4}\b/g),
    ...normalized.matchAll(/\+?\d{1,4}[-.\s]?\d{2,5}[-.\s]?\d{5,8}\b/g),
  ]
    .map((match) => (Array.isArray(match) ? match[0] : match))
    .filter(Boolean);
  const validPhoneCandidates = phoneCandidates.filter((candidate) => {
    const cleaned = normalizeText(candidate);
    const digits = cleaned.replace(/\D/g, "");
    if (digits.length < 8) return false;
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(cleaned)) return false;
    if (/^(19|20)\d{2}/.test(digits) || /(19|20)\d{2}$/.test(digits)) return false;
    return true;
  });
  const phoneMatch =
    validPhoneCandidates.find((candidate) => /^\+91/.test(candidate)) ||
    validPhoneCandidates.find((candidate) => candidate === phoneLabelMatch?.[1]) ||
    validPhoneCandidates[0];

  const explicitAddressMatch = normalized.match(
    /\baddress\s*[:\-]\s*(.{25,260}?)(?=\b(?:phone|tel|email|fax|website)\b|$)/i
  );
  const officeAddressMatch = normalized.match(
    /(?:registered office|global headquarters|head office|corporate office|address)[:\s-]+(.{25,260}?)(?=(?:phone|tel|email|fax|$))/i
  );
  const addressMatch = explicitAddressMatch || officeAddressMatch;
  let address = addressMatch ? normalizeText(addressMatch[1]) : "";
  if (!address) {
    const indiaAddressMatch = normalized.match(
      /([A-Z0-9][A-Za-z0-9\s,.'&()/-]{25,260?(?:Maharashtra|India)[A-Za-z0-9\s,.'&()/-]{0,40})(?=\s*(?:\+91|phone|tel|email|$))/i
    );
    address = indiaAddressMatch ? normalizeText(indiaAddressMatch[1]) : "";
  }
  if (address && phoneMatch) {
    address = normalizeText(address.split(phoneMatch)[0]);
  }
  address = normalizeText(
    address
      .replace(/<[^>]+>/g, " ")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
      .split(/\b(?:copyright|privacy policy|legal notice|site map|designed)\b/i)[0]
      .split(/\.(?:png|jpe?g|webp|svg)\b/i)[0]
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
  );

  return {
    phone: phoneMatch ? normalizeText(phoneMatch) : "",
    email: emailMatch ? emailMatch[0] : undefined,
    address,
  };
}

function htmlToText($) {
  const body = $("body").clone();
  body.find("script, style").remove();
  body.find("br, p, div, li, tr, h1, h2, h3, h4, h5, h6, section, article").append(" ");
  return normalizeText(body.text().replace(/\u00a0/g, " "));
}

function absoluteUrl(href, baseUrl) {
  if (
    !href ||
    /^javascript:/i.test(href) ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("#")
  ) {
    return "";
  }

  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return "";
  }
}

function findBestWebsiteUrl($, element, baseUrl) {
  const links = [];

  $(element)
    .find("a[href]")
    .addBack("a[href]")
    .each((_, anchor) => {
      const href = $(anchor).attr("href") || "";
      const label = normalizeText($(anchor).text());
      const url = absoluteUrl(href, baseUrl);
      if (!url) return;
      links.push({ url, label });
    });

  const externalLinks = links.filter((link) => {
    try {
      return new URL(link.url).hostname !== new URL(baseUrl).hostname;
    } catch {
      return false;
    }
  });

  return (
    externalLinks.find((link) => /contact|website|www|http/i.test(`${link.label} ${link.url}`))?.url ||
    externalLinks[0]?.url ||
    links.find((link) => /contact|website|client|details?/i.test(`${link.label} ${link.url}`))?.url ||
    ""
  );
}

async function fetchHtml(url, timeout = 12000) {
  const response = await axios.get(url, {
    timeout,
    headers: REQUEST_HEADERS,
    maxRedirects: 5,
  });
  return response.data;
}

export async function verifyCompanyWithAI(candidate) {
  if (!process.env.OPENAI_API_KEY || process.env.LEAD_AI_VERIFY === "false") {
    return null;
  }

  try {
    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "company_verification",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                isCompany: { type: "boolean" },
                confidence: { type: "number", minimum: 0, maximum: 1 },
                canonicalName: { type: "string" },
                reason: { type: "string" },
              },
              required: ["isCompany", "confidence", "canonicalName", "reason"],
            },
          },
        },
        messages: [
          {
            role: "system",
            content:
              "You verify Indian industrial directory entries. Return true only for actual company/legal entity names. Reject navigation labels, government departments, statistics, headings, menu items, and generic page labels.",
          },
          {
            role: "user",
            content: JSON.stringify({
              candidateName: candidate.companyName,
              sourceName: candidate.sourceName,
              sourceUrl: candidate.sourceUrl,
              websiteUrl: candidate.websiteUrl,
              surroundingText: candidate.context.slice(0, 1500),
            }),
          },
        ],
      },
      {
        timeout: 20000,
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch (error) {
    console.warn(`[AI Verify Warning] ${candidate.companyName}: ${error.message}`);
    return null;
  }
}

export async function enrichFromCompanyWebsite(candidate) {
  if (!candidate.websiteUrl) return candidate;

  try {
    const html = await fetchHtml(candidate.websiteUrl, 10000);
    const $ = cheerio.load(html);
    const pageText = htmlToText($);
    const baseDetails = extractContactDetails(pageText);

    let contactDetails = baseDetails;
    const contactUrl =
      $("a[href]")
        .map((_, anchor) => {
          const label = normalizeText($(anchor).text());
          const href = $(anchor).attr("href") || "";
          const url = absoluteUrl(href, candidate.websiteUrl);
          return CONTACT_LINK_HINTS.some((hint) => `${label} ${href}`.toLowerCase().includes(hint)) ? url : "";
        })
        .get()
        .find(Boolean) || "";

    if (contactUrl && contactUrl !== candidate.websiteUrl) {
      try {
        const contactHtml = await fetchHtml(contactUrl, 10000);
        contactDetails = {
          ...baseDetails,
          ...Object.fromEntries(
            Object.entries(extractContactDetails(htmlToText(cheerio.load(contactHtml)))).filter(
              ([, value]) => Boolean(value)
            )
          ),
        };
      } catch (error) {
        console.warn(`[Contact Enrich Warning] ${contactUrl}: ${error.message}`);
      }
    }

    return {
      ...candidate,
      phone: candidate.phone || contactDetails.phone,
      email: candidate.email || contactDetails.email,
      address: contactDetails.address || candidate.address,
      contactPageUrl: contactUrl,
    };
  } catch (error) {
    console.warn(`[Website Enrich Warning] ${candidate.websiteUrl}: ${error.message}`);
    return candidate;
  }
}

export function buildLead(candidate, source, fallbackContactPerson = "Company Desk") {
  const details = extractContactDetails(candidate.context);
  return {
    companyName: normalizeText(candidate.companyName).replace(/^[0-9.)-]+\s*/, ""),
    contactPerson: candidate.contactPerson || fallbackContactPerson,
    phone: candidate.phone || details.phone,
    email: candidate.email || details.email,
    products: candidate.products || "Industrial Products & Services",
    sourceName: source.name,
    sourceUrl: source.url,
    regionId: source.regionId,
    address: candidate.address || details.address || `${source.name} Cluster`,
    websiteUrl: candidate.websiteUrl || "",
    contactPageUrl: candidate.contactPageUrl || "",
    verification: candidate.verification || "Heuristic company-name verification",
  };
}

export async function collectCandidates($, source) {
  const candidates = [];

  $("table tr").each((_, row) => {
    const cells = $(row)
      .find("td, th")
      .map((__, cell) => normalizeText($(cell).text()))
      .get()
      .filter(Boolean);

    if (cells.length < 2) return;

    const context = cells.join(" | ");
    const companyName = cells
      .filter((cell) => !/^sr\.?\s*no\.?$|^no\.?$|^name$|^company\s*name$/i.test(cell))
      .sort((a, b) => companyConfidenceScore(b, context) - companyConfidenceScore(a, context))[0];

    if (companyName && companyConfidenceScore(companyName, context) >= 55) {
      candidates.push({
        companyName,
        context,
        websiteUrl: findBestWebsiteUrl($, row, source.url),
        sourceName: source.name,
        sourceUrl: source.url,
      });
    }
  });

  $(".card, .directory-item, .company-item, .list-group-item, .vendor, article, .box, li").each((_, element) => {
    const context = normalizeText($(element).text());
    if (!context) return;

    const title = normalizeText(
      $(element).find("h1, h2, h3, h4, h5, h6, strong, a, .title, .company-name").first().text()
    );

    if (title && companyConfidenceScore(title, context) >= 55) {
      candidates.push({
        companyName: title,
        context,
        websiteUrl: findBestWebsiteUrl($, element, source.url),
        sourceName: source.name,
        sourceUrl: source.url,
      });
    }
  });

  $("a[href]").each((_, anchor) => {
    const companyName = normalizeText($(anchor).text());
    const href = $(anchor).attr("href") || "";
    const context = normalizeText($(anchor).closest("tr, li, .card, .box, article, div").text());

    if (companyConfidenceScore(companyName, `${context} ${href}`) >= 75) {
      candidates.push({
        companyName,
        context,
        websiteUrl: findBestWebsiteUrl($, anchor, source.url),
        sourceName: source.name,
        sourceUrl: source.url,
      });
    }
  });

  return uniqBy(candidates, (candidate) => normalizeText(candidate.companyName).toLowerCase());
}

/**
 * Universal web scraper parser using Cheerio for industrial directories & company websites.
 * Extracts only likely company entities, optionally verifies them with AI, and enriches
 * contact data from official/contact pages when a website URL is present.
 */
export async function parseCheerioTableSource(source) {
  try {
    const html = await fetchHtml(source.url);
    const $ = cheerio.load(html);
    const candidates = await collectCandidates($, source);
    return verifyEnrichAndBuildLeads(candidates, source);
  } catch (error) {
    console.warn(`[Cheerio Scraper Warning] HTTP request to ${source.url} failed/blocked: ${error.message}`);
    return [];
  }
}

export async function verifyEnrichAndBuildLeads(candidates, source) {
  const verifiedLeads = [];

  for (const candidate of candidates) {
    const heuristicScore = Math.min(companyConfidenceScore(candidate.companyName, candidate.context), 100);
    const aiResult = await verifyCompanyWithAI(candidate);

    if (aiResult && (!aiResult.isCompany || aiResult.confidence < 0.65)) {
      continue;
    }

    if (!aiResult && heuristicScore < 65 && !candidate.websiteUrl) {
      continue;
    }

    const enriched = await enrichFromCompanyWebsite({
      ...candidate,
      companyName: aiResult?.canonicalName || candidate.companyName,
      verification: aiResult
        ? `AI verified (${Math.round(aiResult.confidence * 100)}%): ${aiResult.reason}`
        : `Heuristic verified (${heuristicScore}/100)`,
    });

    verifiedLeads.push(buildLead(enriched, source));
  }

  return verifiedLeads;
}
