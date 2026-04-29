#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import readline from "node:readline/promises";
import { chromium } from "@playwright/test";

const TARGET_URL = "https://order.toasttab.com/online/grassa-gramma";
const OUTPUT_PATH = path.resolve("data/raw/toast-menu.json");
const PROFILE_DIR = path.resolve(".playwright-cli/toast-profile");

function parseArgs(argv) {
  const args = {
    snapshot: null,
    timeoutMs: 180000
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--snapshot") {
      args.snapshot = argv[i + 1] ?? null;
      i += 1;
    } else if (token.startsWith("--timeout-ms=")) {
      args.timeoutMs = Number(token.split("=")[1]) || args.timeoutMs;
    }
  }
  return args;
}

function absoluteUrl(maybeRelative) {
  if (!maybeRelative || typeof maybeRelative !== "string") return null;
  if (maybeRelative.startsWith("http://") || maybeRelative.startsWith("https://")) return maybeRelative;
  if (maybeRelative.startsWith("/")) return `https://order.toasttab.com${maybeRelative}`;
  return null;
}

function cleanText(value) {
  if (!value) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function parseSnapshotLine(line) {
  const trimmed = line.trim();
  const headingMatch = trimmed.match(/^- heading "(.+?)" \[level=(\d+)\](?:\s+\[ref=.*\])?/);
  if (headingMatch) {
    return { type: "heading", text: cleanText(headingMatch[1]), level: Number(headingMatch[2]) };
  }

  const navButtonMatch = trimmed.match(/^- button "(.+?)" \[ref=.*\] \[cursor=pointer\]:?$/);
  if (navButtonMatch) {
    return { type: "button", text: cleanText(navButtonMatch[1]) };
  }

  const linkMatch = trimmed.match(/^- link "(.+?)" \[ref=.*\]/);
  if (linkMatch) {
    return { type: "item-link", label: cleanText(linkMatch[1]) };
  }

  const urlMatch = trimmed.match(/^- \/url: (.+)$/);
  if (urlMatch) {
    return { type: "url", url: cleanText(urlMatch[1]) };
  }

  const genericMatch = trimmed.match(/^- generic(?:\s+\[ref=.*\])?:\s*(.+)$/);
  if (genericMatch) {
    return { type: "generic-text", text: cleanText(genericMatch[1]) };
  }

  return null;
}

function parseSnapshotText(snapshotText, sourceLabel) {
  const lines = snapshotText.split("\n");
  const data = {
    source: "snapshot",
    sourceLabel,
    scrapedAt: new Date().toISOString(),
    url: TARGET_URL,
    tabs: []
  };

  const tabNames = [];
  let inMenuNavigation = false;
  let currentTab = null;
  let currentCategory = null;
  let pendingItem = null;
  let pendingItemIndent = -1;

  for (const line of lines) {
    const indent = line.search(/\S|$/);
    if (line.includes('navigation "Menu navigation"')) {
      inMenuNavigation = true;
      continue;
    }
    if (inMenuNavigation && line.includes('- button "Search"')) {
      inMenuNavigation = false;
      continue;
    }

    const parsed = parseSnapshotLine(line);
    if (!parsed) continue;

    if (parsed.type === "heading" && parsed.text === "Featured Items" && parsed.level === 3) {
      continue;
    }

    if (inMenuNavigation && parsed.type === "button") {
      const title = parsed.text;
      if (!tabNames.includes(title) && title !== "Search") tabNames.push(title);
      continue;
    }

    if (parsed.type === "heading" && parsed.level === 2 && tabNames.includes(parsed.text)) {
      currentTab = {
        tab: parsed.text,
        categories: []
      };
      data.tabs.push(currentTab);
      currentCategory = null;
      pendingItem = null;
      pendingItemIndent = -1;
      continue;
    }

    if (parsed.type === "heading" && parsed.level === 3 && currentTab && (!pendingItem || indent <= pendingItemIndent)) {
      currentCategory = {
        category: parsed.text,
        items: []
      };
      currentTab.categories.push(currentCategory);
      pendingItem = null;
      pendingItemIndent = -1;
      continue;
    }

    if (parsed.type === "item-link" && currentTab && currentCategory) {
      pendingItem = {
        name: null,
        description: null,
        price: null,
        itemUrl: null,
        imageUrl: null,
        _rawLabel: parsed.label
      };
      currentCategory.items.push(pendingItem);
      pendingItemIndent = indent;
      const priceMatch = parsed.label.match(/(\$\d+(?:\.\d{2})?\+?)\s*$/);
      if (priceMatch) pendingItem.price = priceMatch[1];
      continue;
    }

    if (parsed.type === "url" && pendingItem) {
      pendingItem.itemUrl = absoluteUrl(parsed.url);
      continue;
    }

    if (parsed.type === "heading" && parsed.level === 3 && pendingItem && indent > pendingItemIndent && !pendingItem.name) {
      pendingItem.name = parsed.text;
      continue;
    }

    if (pendingItem && indent > pendingItemIndent && parsed.type === "generic-text") {
      if (parsed.text && !pendingItem.description) {
        const cleaned = parsed.text;
        const isPriceOnly = /^\$[0-9]+(?:\.[0-9]{2})?\+?$/.test(cleaned);
        if (!isPriceOnly && cleaned !== "OUT OF STOCK") {
          pendingItem.description = cleaned;
        }
      }
      const maybePrice = parsed.text.match(/\$[0-9]+(?:\.[0-9]{2})?\+?/);
      if (maybePrice && !pendingItem.price) pendingItem.price = maybePrice[0];
    }
  }

  for (const tab of data.tabs) {
    for (const category of tab.categories) {
      category.items = category.items
        .map((item) => ({
          name: cleanText(item.name),
          description: (() => {
            const explicit = cleanText(item.description);
            if (explicit) return explicit;
            const raw = cleanText(item._rawLabel);
            const name = cleanText(item.name);
            if (!raw || !name || !raw.startsWith(name)) return null;
            const withoutName = raw.slice(name.length).trim();
            const withoutPrice = withoutName.replace(/\$[0-9]+(?:\.[0-9]{2})?\+?\s*$/, "").trim();
            return withoutPrice || null;
          })(),
          price: item.price || null,
          itemUrl: item.itemUrl || null,
          imageUrl: item.imageUrl || null
        }))
        .filter((item) => item.name);
    }
    tab.categories = tab.categories.filter((category) => category.items.length > 0);
  }
  data.tabs = data.tabs.filter((tab) => tab.categories.length > 0);
  return data;
}

async function isCloudflareInterstitial(page) {
  const content = (await page.content()).toLowerCase();
  return (
    content.includes("cloudflare") ||
    content.includes("verify you are human") ||
    content.includes("checking your browser") ||
    content.includes("attention required")
  );
}

async function waitForCloudflareResolution(page) {
  if (!(await isCloudflareInterstitial(page))) return;
  console.log("Cloudflare verification detected. Complete it in the opened browser window.");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let resolved = false;
  while (!resolved) {
    await rl.question('Press Enter after verification succeeds (or type "skip" then Enter to continue anyway): ');
    await page.waitForTimeout(1500);
    resolved = !(await isCloudflareInterstitial(page));
    if (!resolved) {
      console.log("Cloudflare page is still active; waiting for another attempt.");
    }
  }
  rl.close();
}

async function scrapeLive(timeoutMs) {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    channel: "chrome",
    headless: false,
    viewport: { width: 1440, height: 1024 }
  });

  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(TARGET_URL, { waitUntil: "domcontentloaded", timeout: timeoutMs });
    await waitForCloudflareResolution(page);
    await page.waitForLoadState("networkidle", { timeout: timeoutMs }).catch(() => {});

    const liveData = await page.evaluate(() => {
      const normalize = (value) => (value || "").replace(/\s+/g, " ").trim();
      const makeAbsolute = (value) => {
        if (!value) return null;
        if (value.startsWith("http://") || value.startsWith("https://")) return value;
        if (value.startsWith("/")) return `https://order.toasttab.com${value}`;
        return null;
      };

      const tabs = Array.from(document.querySelectorAll('nav[aria-label="Menu navigation"] button'))
        .map((button) => normalize(button.textContent))
        .filter((text) => text && text.toLowerCase() !== "search");

      const result = {
        source: "live",
        sourceLabel: TARGET_URL,
        scrapedAt: new Date().toISOString(),
        url: TARGET_URL,
        tabs: []
      };

      const tabPanels = Array.from(document.querySelectorAll('[role="tabpanel"], [aria-label][role="region"]'));
      for (const panel of tabPanels) {
        const tabName = normalize(panel.querySelector("h2")?.textContent);
        if (!tabName || !tabs.includes(tabName)) continue;

        const tabData = { tab: tabName, categories: [] };
        const categoryContainers = Array.from(panel.querySelectorAll("h3")).map((heading) => heading.closest("div")).filter(Boolean);
        const seenCategories = new Set();

        for (const container of categoryContainers) {
          const categoryHeading = container.querySelector("h3");
          const categoryName = normalize(categoryHeading?.textContent);
          if (!categoryName || seenCategories.has(categoryName)) continue;
          seenCategories.add(categoryName);

          const itemLinks = Array.from(container.querySelectorAll('a[href*="/online/grassa-gramma/item-"]'));
          const items = [];
          const seenItemUrls = new Set();

          for (const link of itemLinks) {
            const href = makeAbsolute(link.getAttribute("href"));
            if (!href || seenItemUrls.has(href)) continue;
            seenItemUrls.add(href);

            const name = normalize(link.querySelector("h3")?.textContent) || normalize(link.textContent).split("$")[0].trim();
            const priceMatch = normalize(link.textContent).match(/\$[0-9]+(?:\.[0-9]{2})?\+?/);
            const price = priceMatch ? priceMatch[0] : null;

            const textCandidates = Array.from(link.querySelectorAll("div, p, span"))
              .map((el) => normalize(el.textContent))
              .filter(Boolean);
            const description = textCandidates.find((text) => text !== name && text !== price && !text.startsWith("$")) ?? null;

            const imageEl = link.querySelector("img");
            const imageUrl = makeAbsolute(imageEl?.getAttribute("src") || imageEl?.getAttribute("data-src") || null);

            items.push({
              name,
              description,
              price,
              itemUrl: href,
              imageUrl
            });
          }

          if (items.length > 0) {
            tabData.categories.push({
              category: categoryName,
              items
            });
          }
        }

        if (tabData.categories.length > 0) {
          result.tabs.push(tabData);
        }
      }

      return result;
    });

    return liveData;
  } finally {
    await context.close();
  }
}

async function writeOutput(jsonData) {
  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(jsonData, null, 2)}\n`, "utf8");
}

function summarize(data) {
  const tabs = data.tabs.length;
  const categories = data.tabs.reduce((sum, tab) => sum + tab.categories.length, 0);
  const items = data.tabs.reduce(
    (sum, tab) => sum + tab.categories.reduce((catSum, category) => catSum + category.items.length, 0),
    0
  );
  return { tabs, categories, items };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let data;

  if (args.snapshot) {
    const snapshotPath = path.resolve(args.snapshot);
    const snapshotText = await fs.readFile(snapshotPath, "utf8");
    data = parseSnapshotText(snapshotText, snapshotPath);
  } else {
    data = await scrapeLive(args.timeoutMs);
  }

  await writeOutput(data);
  const totals = summarize(data);
  console.log(
    `Wrote ${OUTPUT_PATH} (${totals.tabs} tabs, ${totals.categories} categories, ${totals.items} items, source=${data.source}).`
  );
}

main().catch((error) => {
  console.error("Toast scrape failed:", error);
  process.exitCode = 1;
});
