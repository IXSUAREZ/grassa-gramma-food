import fs from "node:fs/promises";
import path from "node:path";
import { PDFParse } from "pdf-parse";

const PAGE_URL = "https://www.grassagramma.com/menus-authentic-italian-food";
const OUTPUT_JSON = "data/raw/grassa-pdf-prices.json";

function cleanText(value) {
  return value.replace(/\s+/g, " ").replace(/\u00a0/g, " ").trim();
}

function isSectionCandidate(line) {
  if (!line) return false;
  if (line.length > 42) return false;
  if (/^\$\d/.test(line)) return false;
  if (/[.:;!?]$/.test(line)) return false;
  return /^[A-Za-z&*' -]+$/.test(line);
}

function findPriceTokens(line) {
  return line.match(/\$?\d{1,3}(?:\.\d{2})?/g) ?? [];
}

function toPriceNumber(token) {
  const n = Number(token.replace("$", ""));
  return Number.isFinite(n) ? n : null;
}

async function findPdfUrl() {
  const res = await fetch(PAGE_URL);
  if (!res.ok) throw new Error(`Failed to fetch page (${res.status})`);
  const html = await res.text();
  const match = html.match(/https?:\/\/[^"' )>]+\.pdf[^"' )>]*/i);
  if (!match) throw new Error("Could not find a linked PDF URL in menu page.");
  return match[0];
}

function parsePriceEntries(pdfText) {
  const lines = pdfText
    .split("\n")
    .map((line) => cleanText(line))
    .filter(Boolean);

  const entries = [];
  const sections = [];
  let currentSection = null;

  for (const line of lines) {
    if (isSectionCandidate(line) && !findPriceTokens(line).length) {
      currentSection = line;
      if (!sections.includes(line)) sections.push(line);
      continue;
    }

    const prices = findPriceTokens(line);
    if (!prices.length) continue;

    const normalizedPrices = prices.map(toPriceNumber).filter((n) => n != null);
    const name = cleanText(line.replace(/\$?\d{1,3}(?:\.\d{2})?/g, " "));
    entries.push({
      section: currentSection,
      itemText: line,
      itemName: name || null,
      priceText: prices.join(" / "),
      prices: normalizedPrices,
    });
  }

  return { sections, entries, lineCount: lines.length };
}

async function main() {
  await fs.mkdir(path.dirname(OUTPUT_JSON), { recursive: true });

  const pdfUrl = await findPdfUrl();
  const pdfRes = await fetch(pdfUrl);
  if (!pdfRes.ok) throw new Error(`Failed to fetch PDF (${pdfRes.status}): ${pdfUrl}`);
  const pdfBuffer = Buffer.from(await pdfRes.arrayBuffer());

  const parser = new PDFParse({ data: pdfBuffer });
  const parsed = await parser.getText();
  await parser.destroy();
  const parsedEntries = parsePriceEntries(parsed.text || "");

  const payload = {
    sourcePage: PAGE_URL,
    pdfUrl,
    scrapedAt: new Date().toISOString(),
    meta: {
      pages: parsed.total ?? null,
      info: parsed.info ?? null,
      lineCount: parsedEntries.lineCount,
      sectionCount: parsedEntries.sections.length,
      pricedEntryCount: parsedEntries.entries.length,
    },
    sections: parsedEntries.sections,
    pricedEntries: parsedEntries.entries,
  };

  await fs.writeFile(OUTPUT_JSON, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`Wrote ${OUTPUT_JSON}`);
  console.log(`PDF pages: ${payload.meta.pages}, priced entries: ${payload.meta.pricedEntryCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
