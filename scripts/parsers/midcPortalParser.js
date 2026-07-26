import { verifyEnrichAndBuildLeads } from "./cheerioTableParser.js";

const DEFAULT_MIDC_URL = "https://cmsportal.midcindia.org/default.aspx";

function normalizeText(value = "") {
  return value.replace(/\s+/g, " ").trim();
}

function getRegionalOffice(source) {
  return source.regionalOffice || source.portalRegionalOffice || source.roName || "Panvel";
}

function getIndustrialArea(source) {
  return source.industrialArea || source.portalIndustrialArea || source.indAreaName || "MAHAD INDL. AREA";
}

async function selectOptionByText(page, selector, expectedText) {
  await page.waitForSelector(selector, { timeout: 20000 });

  const option = await page.$eval(
    selector,
    (select, text) => {
      const wanted = text.toLowerCase().replace(/\s+/g, " ").trim();
      const options = Array.from(select.options).map((option) => ({
        label: option.textContent.replace(/\s+/g, " ").trim(),
        value: option.value,
      }));
      return (
        options.find((item) => item.label.toLowerCase() === wanted) ||
        options.find((item) => item.label.toLowerCase().includes(wanted)) ||
        options.find((item) => wanted.includes(item.label.toLowerCase()))
      );
    },
    expectedText
  );

  if (!option) {
    const availableOptions = await page.$eval(selector, (select) =>
      Array.from(select.options)
        .map((option) => option.textContent.replace(/\s+/g, " ").trim())
        .filter(Boolean)
    );
    throw new Error(`MIDC dropdown option "${expectedText}" not found. Available: ${availableOptions.join(", ")}`);
  }

  await page.selectOption(selector, option.value);
  return option;
}

async function clickAndWait(page, selector) {
  await Promise.all([
    page.waitForLoadState("domcontentloaded", { timeout: 30000 }).catch(() => {}),
    page.click(selector),
  ]);
}

async function extractMidcClients(page, source, regionalOffice, industrialArea) {
  await page.waitForSelector("#ucClient_dlClient, .Clientlbl", { timeout: 20000 });

  return page.evaluate(
    ({ sourceName, sourceUrl, regionId, regionalOfficeName, industrialAreaName }) => {
      const clean = (value = "") => value.replace(/\s+/g, " ").trim();
      const nameNodes = Array.from(document.querySelectorAll("[id$='_lblClient_Name'], .Clientlbl"));

      return nameNodes
        .map((node) => {
          const idPrefix = node.id.replace(/_lblClient_Name$/, "");
          const container = node.closest("td") || node.parentElement;
          const product =
            clean(document.getElementById(`${idPrefix}_lblProductName`)?.textContent || "") ||
            clean(container?.querySelector("[id$='_lblProductName']")?.textContent || "");
          const description =
            clean(document.getElementById(`${idPrefix}_lblClientDesc`)?.textContent || "") ||
            clean(container?.querySelector("[id$='_lblClientDesc']")?.textContent || "");
          const websiteAnchor =
            document.getElementById(`${idPrefix}_hlWebsite`) ||
            container?.querySelector("a[id$='_hlWebsite'], a[href^='http']");
          const websiteUrl = websiteAnchor?.href || "";
          const companyName = clean(node.textContent || "");
          const context = clean(
            [companyName, product && `Product Name: ${product}`, websiteUrl && `Website: ${websiteUrl}`, description]
              .filter(Boolean)
              .join(" | ")
          );

          return {
            companyName,
            products: product || description || "Industrial Products & Services",
            websiteUrl,
            context,
            sourceName,
            sourceUrl,
            regionId,
            address: `${industrialAreaName}, ${regionalOfficeName} MIDC`,
          };
        })
        .filter((client) => client.companyName);
    },
    {
      sourceName: source.name,
      sourceUrl: source.url || DEFAULT_MIDC_URL,
      regionId: source.regionId,
      regionalOfficeName: regionalOffice,
      industrialAreaName: industrialArea,
    }
  );
}

export async function parseMidcPortalSource(source) {
  const regionalOffice = getRegionalOffice(source);
  const industrialArea = getIndustrialArea(source);
  const portalUrl = source.url || DEFAULT_MIDC_URL;
  let browser;

  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    await page.goto(portalUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await selectOptionByText(page, "#ddlRo", regionalOffice);
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll("#ddlIndArea option")).some((option) => option.value !== "0"),
      null,
      { timeout: 20000 }
    );
    await selectOptionByText(page, "#ddlIndArea", industrialArea);
    await clickAndWait(page, "#btnSearch");
    await page.waitForSelector("#lnkClients", { timeout: 20000 });
    await clickAndWait(page, "#lnkClients");

    const candidates = await extractMidcClients(page, source, regionalOffice, industrialArea);
    const parserSource = {
      ...source,
      name: `${source.name || "MIDC Portal"} (${regionalOffice} / ${industrialArea})`,
      url: portalUrl,
    };

    console.log(
      `   🏭 MIDC portal selected ${regionalOffice} → ${industrialArea}; found ${candidates.length} client record(s).`
    );

    return verifyEnrichAndBuildLeads(candidates, parserSource);
  } catch (error) {
    console.warn(
      `[MIDC Portal Warning] ${regionalOffice} / ${industrialArea} at ${portalUrl} failed: ${error.message}`
    );
    return [];
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
