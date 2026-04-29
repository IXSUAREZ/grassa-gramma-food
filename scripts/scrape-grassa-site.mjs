import fs from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";

const PAGE_URL = "https://www.grassagramma.com/menus-authentic-italian-food";
const OUTPUT_JSON = "data/raw/grassa-site-menu.json";
const IMAGE_DIR = "public/images/menu";

const SECTION_HEADINGS = new Set([
  "House Cocktails",
  "Appetizers",
  "Wood Fired Starters",
  "Fresh Salads",
  "Signature Entrees",
  "Pasta Dishes",
  "Sharable Sides",
  "*Optional Salad Additions",
  "*Optional Pasta Additions",
]);

const STOP_HEADINGS = new Set([
  "View PDF version of menu",
  "View PDF",
  "Authentic Italian foods.",
  "LOCATION",
  "HOURS",
  "SUBSCRIBE",
  "CONTACT US",
]);

const ITEM_LIKE_BLACKLIST = new Set(["Grassa Gramma Authentic Italian"]);

function cleanText(value) {
  return value.replace(/\s+/g, " ").replace(/\u00a0/g, " ").trim();
}

function parseWidthHeightFromWixUrl(url) {
  const match = url.match(/\/w_(\d+),h_(\d+)/i);
  if (!match) return null;
  return { width: Number(match[1]), height: Number(match[2]) };
}

function looksLikeLikelyMenuImage(url) {
  if (!/^https?:\/\/static\.(wixstatic|parastorage)\.com/i.test(url)) return false;
  const pathname = new URL(url).pathname.toLowerCase();
  if (!/\.(jpg|jpeg|png|webp)$/.test(pathname)) return false;
  const dims = parseWidthHeightFromWixUrl(url);
  if (dims && (dims.width < 120 || dims.height < 120)) return false;
  if (/icon|favicon|logo|social|fonts|sprite|d3470ec8|d7ffe259/i.test(url)) return false;
  return true;
}

function sanitizeSegment(value) {
  return value.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();
}

async function downloadImage(url, outputDir, index) {
  const parsed = new URL(url);
  const extRaw = path.extname(parsed.pathname).toLowerCase();
  const ext = extRaw && extRaw.length <= 5 ? extRaw : ".jpg";
  const stem = sanitizeSegment(path.basename(parsed.pathname, extRaw)) || `image-${index}`;
  const filename = `${String(index + 1).padStart(2, "0")}-${stem}${ext}`;
  const absPath = path.join(outputDir, filename);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image download failed (${res.status}): ${url}`);
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`Non-image response content-type: ${contentType || "unknown"}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(absPath, buf);
  return { url, path: absPath, bytes: buf.length };
}

function parseMenuSections(lines) {
  const sections = [];
  let currentSection = null;
  let currentItem = null;
  let inMenuArea = false;

  const pushItem = () => {
    if (!currentSection || !currentItem) return;
    const description = cleanText(currentItem.description.join(" "));
    currentSection.items.push({
      name: currentItem.name,
      description: description || null,
      priceText: null,
    });
    currentItem = null;
  };

  const pushSection = () => {
    if (!currentSection) return;
    pushItem();
    if (currentSection.items.length > 0) sections.push(currentSection);
    currentSection = null;
  };

  for (const line of lines) {
    if (line === "House Cocktails") inMenuArea = true;
    if (!inMenuArea) continue;
    if (STOP_HEADINGS.has(line)) break;

    if (SECTION_HEADINGS.has(line)) {
      pushSection();
      currentSection = { section: line, items: [] };
      continue;
    }

    if (!currentSection) continue;
    if (ITEM_LIKE_BLACKLIST.has(line)) continue;

    const looksLikeItemTitle =
      line.length <= 64 &&
      !/[.;:!?]$/.test(line) &&
      !/\b(and|with|of|the|fresh|house|made|topped|served|grilled)\b/i.test(line) &&
      !/^\*?optional\b/i.test(line);

    if (looksLikeItemTitle) {
      pushItem();
      currentItem = { name: line, description: [] };
      continue;
    }

    if (!currentItem) continue;
    currentItem.description.push(line);
  }

  pushSection();
  return sections;
}

async function main() {
  await fs.mkdir(path.dirname(OUTPUT_JSON), { recursive: true });
  await fs.mkdir(IMAGE_DIR, { recursive: true });
  const priorFiles = await fs.readdir(IMAGE_DIR).catch(() => []);
  await Promise.all(priorFiles.map((name) => fs.rm(path.join(IMAGE_DIR, name), { force: true })));

  const res = await fetch(PAGE_URL);
  if (!res.ok) throw new Error(`Failed to fetch page (${res.status})`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const textNodes = [];
  $("h1,h2,h3,h4,p,span,a,li").each((_, el) => {
    const text = cleanText($(el).text() || "");
    if (text.length > 2) textNodes.push(text);
  });

  const dedupedLines = [];
  for (const line of textNodes) {
    if (dedupedLines[dedupedLines.length - 1] !== line) dedupedLines.push(line);
  }

  const sections = parseMenuSections(dedupedLines);

  const imageUrlSet = new Set();
  $("img,meta,link").each((_, el) => {
    const tag = el.tagName?.toLowerCase();
    const src =
      $(el).attr("src") ||
      $(el).attr("data-src") ||
      (tag === "meta" ? $(el).attr("content") : null) ||
      $(el).attr("href");
    if (!src) return;
    try {
      const url = new URL(src, PAGE_URL).href;
      if (looksLikeLikelyMenuImage(url)) imageUrlSet.add(url);
    } catch {
      // ignore invalid URLs
    }
  });

  const inlineMatches = html.match(/https?:\\\/\\\/static\.(?:wixstatic|parastorage)\.com[^"' )>\s]+\.(?:jpg|jpeg|png|webp)[^"' )>\s]*/gi) || [];
  for (const escaped of inlineMatches) {
    const url = escaped.replaceAll("\\/", "/");
    if (looksLikeLikelyMenuImage(url)) imageUrlSet.add(url);
  }

  const imageUrls = [...imageUrlSet];
  const representative = imageUrls.slice(0, 12);
  const downloads = [];

  for (let i = 0; i < representative.length; i += 1) {
    try {
      const downloaded = await downloadImage(representative[i], IMAGE_DIR, i);
      downloads.push({
        sourceUrl: downloaded.url,
        localPath: path.relative(process.cwd(), downloaded.path),
        bytes: downloaded.bytes,
      });
    } catch (err) {
      downloads.push({
        sourceUrl: representative[i],
        localPath: null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const pdfUrl =
    [...html.matchAll(/https?:\/\/[^"' )>]+\.pdf[^"' )>]*/gi)].map((m) => m[0])[0] ??
    null;

  const payload = {
    source: PAGE_URL,
    scrapedAt: new Date().toISOString(),
    pdfUrl,
    sections,
    imageUrls,
    downloadedImages: downloads,
  };

  await fs.writeFile(OUTPUT_JSON, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`Wrote ${OUTPUT_JSON}`);
  console.log(`Sections: ${sections.length}, image URLs: ${imageUrls.length}, downloaded: ${downloads.filter((d) => d.localPath).length}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
