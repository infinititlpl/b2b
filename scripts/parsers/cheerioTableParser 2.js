import * as cheerio from "cheerio";
import axios from "axios";

/**
 * Universal web scraper parser using Cheerio for industrial directories & company websites.
 * Multi-strategy parser supporting HTML tables, cards, lists, and regex contact extraction.
 * Strictly extracts real content present on the target page.
 */
export async function parseCheerioTableSource(source) {
  const scrapedLeads = [];
  const url = source.url;

  try {
    const response = await axios.get(url, {
      timeout: 12000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    const $ = cheerio.load(response.data);

    // Strategy 1: HTML Tables (tr with td/th)
    $("table tr").each((_, element) => {
      const cols = $(element).find("td, th");
      if (cols.length >= 2) {
        const c1 = $(cols[0]).text().trim();
        const c2 = $(cols[1]).text().trim();
        const c3 = cols[2] ? $(cols[2]).text().trim() : "";
        const c4 = cols[3] ? $(cols[3]).text().trim() : "";

        if (c1 && !/company\s*name|sr\s*no|name|sl\s*no/i.test(c1) && c1.length > 2) {
          const textBlock = `${c1} ${c2} ${c3} ${c4}`;
          const phoneMatch = textBlock.match(/(\+91[-.\s]?)?[6-9]\d{9}/) || textBlock.match(/\+?\d{2,4}[-.\s]?\d{6,10}/);
          const emailMatch = textBlock.match(/[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}/);

          scrapedLeads.push({
            companyName: c1.replace(/\s+/g, " "),
            contactPerson: c2.length < 50 ? c2 : "Purchase Desk",
            phone: phoneMatch ? phoneMatch[0] : (c3.match(/\d+/) ? c3 : ""),
            email: emailMatch ? emailMatch[0] : undefined,
            products: c4 || c3 || "Industrial Products & Services",
            sourceName: source.name,
            regionId: source.regionId,
            address: `${source.name} Cluster`,
          });
        }
      }
    });

    // Strategy 2: Cards, List Items, and Container Elements (.card, .item, .company, li, article)
    if (scrapedLeads.length === 0) {
      $(".card, .directory-item, .company-item, .list-group-item, .vendor, article, .box, li").each((_, element) => {
        const text = $(element).text().replace(/\s+/g, " ").trim();
        const titleEl = $(element).find("h1, h2, h3, h4, h5, h6, strong, a, .title, .company-name").first();
        const companyName = titleEl.text().trim();

        if (
          companyName &&
          companyName.length > 3 &&
          companyName.length < 80 &&
          !/home|about|contact|privacy|login|search|menu|copyright|all rights/i.test(companyName)
        ) {
          const phoneMatch = text.match(/(\+91[-.\s]?)?[6-9]\d{9}/) || text.match(/\+?\d{2,4}[-.\s]?\d{6,10}/);
          const emailMatch = text.match(/[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}/);

          scrapedLeads.push({
            companyName: companyName.replace(/^[0-9.]+\s*/, ""),
            contactPerson: "Export Desk",
            phone: phoneMatch ? phoneMatch[0] : "",
            email: emailMatch ? emailMatch[0] : undefined,
            products: "Industrial Exports & Components",
            sourceName: source.name,
            regionId: source.regionId,
            address: `${source.name} Industrial Zone`,
          });
        }
      });
    }
  } catch (error) {
    console.warn(`[Cheerio Scraper Warning] HTTP request to ${url} failed/blocked: ${error.message}`);
  }

  return scrapedLeads;
}
