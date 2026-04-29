import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rawDir = path.join(rootDir, "data", "raw");
const outputFile = path.join(rootDir, "src", "data", "menu.ts");

const sourceFiles = [
  { key: "site", file: "grassa-site-menu.json" },
  { key: "pdf", file: "grassa-pdf-prices.json" },
  { key: "toast", file: "toast-menu.json" },
];

const moduleRules = [
  { module: "wine-glass", tests: ["wine glass", "by the glass", "glass", "gl "] },
  { module: "wine-bottle", tests: ["wine bottle", "bottle", "frizzante", "rosso", "bianco", "rose", "champagne"] },
  { module: "liquor", tests: ["liquor", "bourbon", "brandy", "cognac", "cordial", "gin", "rum", "scotch", "tequila", "vodka", "whiskey", "amaro", "mezcal"] },
  { module: "beer", tests: ["beer", "porter", "pilsner", "lager", "heineken", "stout"] },
  { module: "cocktails", tests: ["house cocktails", "cocktail", "martini", "manhattan", "old fashioned", "spritz", "cello", "basilico"] },
  { module: "dinner-salad", tests: ["salad", "salads", "caesar", "caprese"] },
  { module: "dinner-pasta", tests: ["pasta", "spaghetti", "rigatoni", "gnocchi", "lasagna", "carbonara", "bolognese", "cacio", "scampi", "trifolata"] },
  { module: "dinner-entree", tests: ["entree", "entrees", "salmon", "filet", "veal", "chicken", "catch of the week", "surf"] },
  { module: "dinner-side", tests: ["side", "sides", "brussels", "asparagus", "broccoli", "potatoes", "spinach", "risotto"] },
  { module: "dinner-antipasti", tests: ["appetizer", "appetizers", "antipasti", "starter", "starters", "pizza", "arancini", "fritto", "suppli", "carpaccio", "mussels", "meatball", "artichoke"] },
  { module: "dinner-dessert", tests: ["dessert", "dolci", "tiramisu", "gelato", "cannoli"] },
];

const moduleLabels = {
  "dinner-antipasti": "Appetizers",
  "dinner-salad": "Salads",
  "dinner-pasta": "Pasta",
  "dinner-entree": "Entrees",
  "dinner-side": "Sides",
  "dinner-dessert": "Dessert",
  cocktails: "Cocktails",
  "wine-bottle": "Wine Bottle",
  "wine-glass": "Wine Glass",
  liquor: "Liquor",
  beer: "Beer",
  "mixed-review": "Mixed Review",
};

const requiredModules = Object.keys(moduleLabels);

const sourcePriority = {
  toast: 4,
  merged: 3,
  site: 2,
  pdf: 1,
};

function readJsonIfExists(fileName) {
  const full = path.join(rawDir, fileName);
  if (!fs.existsSync(full)) return null;
  const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
  return { path: full, data: parsed };
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/\u00a0/g, " ")
    .trim();
}

function slugify(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

function normalizeName(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bthe\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePriceText(value) {
  const raw = cleanText(value);
  if (!raw) return "N/A";
  if (/^mkt$/i.test(raw)) return "MKT";
  if (/^\$?\d+(?:\.\d+)?\+?$/.test(raw)) {
    const plus = raw.endsWith("+") ? "+" : "";
    const number = Number(raw.replace(/[$+]/g, ""));
    return `$${number.toFixed(2)}${plus}`;
  }
  return raw;
}

function extractSourceDate(sourceData) {
  const candidates = [
    sourceData?.scrapedAt,
    sourceData?.generatedAt,
    sourceData?.meta?.scrapedAt,
    sourceData?.metadata?.scrapedAt,
  ];
  return candidates.find((candidate) => typeof candidate === "string" && candidate.trim()) ?? new Date().toISOString();
}

function inferModule(tab, category, name, description) {
  const sectionHaystack = `${tab} ${category}`.toLowerCase();
  for (const rule of moduleRules) {
    if (rule.tests.some((test) => sectionHaystack.includes(test))) return rule.module;
  }
  const haystack = `${name} ${description}`.toLowerCase();
  for (const rule of moduleRules) {
    if (rule.tests.some((test) => haystack.includes(test))) return rule.module;
  }
  return "mixed-review";
}

function inferComponents(name, description) {
  const text = cleanText(description);
  const pieces = text
    .split(/[;,•]/)
    .map((part) => cleanText(part.replace(/\.$/, "")))
    .filter((part) => part.length > 2 && !/^\$/.test(part));

  if (pieces.length > 0) return pieces.slice(0, 5);

  const namePieces = cleanText(name)
    .split(/\s+/)
    .filter((part) => part.length > 3)
    .slice(0, 3);
  return namePieces.length ? namePieces : ["house preparation"];
}

function inferVisualDescription(name, description, components, module) {
  if (module === "wine-bottle" || module === "wine-glass") {
    return `${name} is a wine-list item; recognize the producer, grape/style, and whether it is bottle or glass service.`;
  }
  if (module === "liquor" || module === "beer" || module === "cocktails") {
    return `${name} appears as a beverage call with ${components.slice(0, 3).join(", ") || "its listed style"}.`;
  }
  if (description) return `${name} should be recognized by ${description}`;
  return `${name} should be recognized by ${components.slice(0, 3).join(", ") || "its menu category"}.`;
}

function inferEasySell(name, category, priceText, module) {
  if (module === "wine-bottle") return `Use ${name} when a table wants a bottle for pacing through appetizers and entrees.`;
  if (module === "wine-glass") return `Offer ${name} as a low-commitment glass pairing for guests choosing pasta or seafood.`;
  if (module === "cocktails") return `Pitch ${name} as a signature cocktail when guests want something restaurant-specific.`;
  if (module === "liquor") return `Offer ${name} by name for guests asking for a specific spirit style.`;
  if (module === "beer") return `Offer ${name} as the quick beer option for guests who do not want wine or cocktails.`;
  const price = priceText && priceText !== "N/A" ? ` (${priceText})` : "";
  return `Recommend ${name}${price} from ${category} as a confident, concise table-side suggestion.`;
}

function inferWinePairing(module, name, description) {
  const text = `${name} ${description}`.toLowerCase();
  if (module === "wine-bottle" || module === "wine-glass") return "Already a wine item; pair by matching body to the guest's dish.";
  if (module === "cocktails" || module === "liquor" || module === "beer") return "Beverage item; pair with appetizers or first-course pacing.";
  if (/seafood|shrimp|crab|lobster|scallop|salmon|fish|lemon|mussels|calamari/.test(text)) return "Crisp white wine such as Pinot Grigio, Riesling, or a mineral Italian white.";
  if (/cream|butter|cheese|alfredo|carbonara|cacio|risotto/.test(text)) return "Richer white wine or a balanced red if the guest prefers red.";
  if (/tomato|pomodoro|ragu|bolognese|meatball|veal|wagyu|filet|beef/.test(text)) return "Medium-bodied Italian red such as Chianti, Sangiovese, or Montepulciano.";
  if (/pizza|flatbread|pepperoni|soppressata/.test(text)) return "Lively Italian red or sparkling wine.";
  return "Versatile house red or white based on guest preference.";
}

function inferDietaryFlags(name, description) {
  const text = `${name} ${description}`.toLowerCase();
  const flags = [];
  if (/\(v\)|vegetarian|mushroom|caprese|formaggi|margherita|asparagus|broccoli|spinach/.test(text)) flags.push("vegetarian");
  if (/\(gf\)|gluten free|gluten-free/.test(text)) flags.push("gluten-free");
  if (/crab|shrimp|lobster|scallop|salmon|fish|mussels|calamari|seafood/.test(text)) flags.push("seafood");
  if (/wagyu|veal|beef|meatball|sausage|chicken|pepperoni|soppressata|prosciutto|guanciale/.test(text)) flags.push("meat");
  return [...new Set(flags)];
}

function makeItem({ name, category, tab, description, priceText, source, sourceUrls, sourceSeenAt, image, modifiers }) {
  const safeName = cleanText(name);
  const safeCategory = cleanText(category || tab || "Menu");
  const safeDescription = cleanText(description) || `${safeName} from ${safeCategory}.`;
  const module = inferModule(tab, safeCategory, safeName, safeDescription);
  const components = inferComponents(safeName, safeDescription);
  const safePrice = normalizePriceText(priceText);
  return {
    id: `${source}-${slugify(safeName)}-${slugify(safeCategory)}`,
    name: safeName,
    category: safeCategory,
    module,
    source,
    description: safeDescription,
    components,
    price: safePrice === "N/A" ? "" : safePrice,
    priceText: safePrice,
    modifiers: modifiers ?? [],
    ...(image ? { image } : {}),
    visualDescription: inferVisualDescription(safeName, safeDescription, components, module),
    easySell: inferEasySell(safeName, safeCategory, safePrice, module),
    winePairing: inferWinePairing(module, safeName, safeDescription),
    dietaryFlags: inferDietaryFlags(safeName, safeDescription),
    availability: "available",
    section: safeCategory,
    sourceUrls: sourceUrls.filter(Boolean),
    sourceSeenAt,
    lastReviewedAt: sourceSeenAt,
    sourceUpdatedAt: sourceSeenAt,
  };
}

function buildPdfPriceMap(pdfData) {
  const map = new Map();
  for (const entry of pdfData?.pricedEntries ?? []) {
    const name = cleanText(entry.itemName);
    if (!name || name.length < 3) continue;
    if (/^(general manager|owner|developer|executive chef|assistant general manager)$/i.test(name)) continue;
    const price = normalizePriceText(entry.priceText || entry.prices?.[0]);
    const key = normalizeName(name);
    if (!key || !price || price === "N/A") continue;
    map.set(key, { priceText: price, section: entry.section || "", sourceUrl: pdfData.pdfUrl });
  }
  return map;
}

function matchPdfPrice(name, pdfPriceMap) {
  const direct = pdfPriceMap.get(normalizeName(name));
  if (direct) return direct;
  const key = normalizeName(name);
  for (const [pdfName, value] of pdfPriceMap.entries()) {
    if (key && pdfName && (key.includes(pdfName) || pdfName.includes(key))) return value;
  }
  return null;
}

function normalizeSite(siteData, pdfPriceMap) {
  const sourceSeenAt = extractSourceDate(siteData);
  const sourceUrl = siteData?.source ?? "https://www.grassagramma.com/menus-authentic-italian-food";
  const items = [];
  for (const section of siteData?.sections ?? []) {
    for (const rawItem of section.items ?? []) {
      const name = cleanText(rawItem.name);
      const description = cleanText(rawItem.description);
      if (!name || name.length < 3) continue;
      if (!description && name.includes(",")) continue;
      const pdfPrice = matchPdfPrice(name, pdfPriceMap);
      items.push(
        makeItem({
          name,
          category: section.section,
          tab: "Public Menu",
          description,
          priceText: rawItem.priceText || pdfPrice?.priceText,
          source: "site",
          sourceUrls: [sourceUrl, pdfPrice?.sourceUrl],
          sourceSeenAt,
          image: null,
        }),
      );
    }
  }
  return items;
}

function normalizePdfOnly(pdfData, siteNames) {
  const sourceSeenAt = extractSourceDate(pdfData);
  const items = [];
  for (const entry of pdfData?.pricedEntries ?? []) {
    const name = cleanText(entry.itemName);
    if (!name || name.length < 3) continue;
    if (siteNames.has(normalizeName(name))) continue;
    if (/^(general manager|owner|developer|executive chef|assistant general manager|v vegetarian|gf gluten free)$/i.test(name)) continue;
    const priceText = normalizePriceText(entry.priceText);
    if (priceText === "N/A") continue;
    items.push(
      makeItem({
        name,
        category: entry.section || "PDF Menu",
        tab: "PDF Menu",
        description: "",
        priceText,
        source: "pdf",
        sourceUrls: [pdfData?.pdfUrl],
        sourceSeenAt,
      }),
    );
  }
  return items;
}

function normalizeToast(toastData) {
  const sourceSeenAt = extractSourceDate(toastData);
  const items = [];
  for (const tab of toastData?.tabs ?? []) {
    for (const category of tab.categories ?? []) {
      for (const rawItem of category.items ?? []) {
        const name = cleanText(rawItem.name);
        if (!name || name.length < 2) continue;
        const sourceUrls = [toastData.url, rawItem.itemUrl].filter(Boolean);
        items.push(
          makeItem({
            name,
            category: category.category,
            tab: tab.tab,
            description: rawItem.description,
            priceText: rawItem.price,
            source: "toast",
            sourceUrls,
            sourceSeenAt,
            image: rawItem.imageUrl || null,
          }),
        );
      }
    }
  }
  return items;
}

function shouldReplace(existing, incoming) {
  if (existing.section === "Featured Items" && incoming.section !== "Featured Items") return true;
  if (existing.section === "DAILY FEATURES" && incoming.section !== "DAILY FEATURES" && existing.name === incoming.name) return true;
  if (!existing.description && incoming.description) return true;
  if (existing.priceText === "N/A" && incoming.priceText !== "N/A") return true;
  return sourcePriority[incoming.source] > sourcePriority[existing.source] && incoming.description;
}

function mergeItems(items) {
  const byName = new Map();
  for (const item of items) {
    const key = normalizeName(item.name);
    if (!key) continue;
    if (!byName.has(key)) {
      byName.set(key, item);
      continue;
    }
    const existing = byName.get(key);
    const base = shouldReplace(existing, item) ? item : existing;
    const other = base === existing ? item : existing;
    byName.set(key, {
      ...base,
      source: existing.source === item.source ? base.source : "merged",
      description: base.description || other.description,
      price: base.price || other.price,
      priceText: base.priceText !== "N/A" ? base.priceText : other.priceText,
      components: base.components.length >= other.components.length ? base.components : other.components,
      modifiers: [...new Set([...(base.modifiers ?? []), ...(other.modifiers ?? [])])],
      image: base.image || other.image,
      sourceUrls: [...new Set([...(base.sourceUrls ?? []), ...(other.sourceUrls ?? [])])],
      sourceSeenAt: base.sourceSeenAt > other.sourceSeenAt ? base.sourceSeenAt : other.sourceSeenAt,
      sourceUpdatedAt: base.sourceUpdatedAt > other.sourceUpdatedAt ? base.sourceUpdatedAt : other.sourceUpdatedAt,
      lastReviewedAt: base.lastReviewedAt > other.lastReviewedAt ? base.lastReviewedAt : other.lastReviewedAt,
    });
  }

  return Array.from(byName.values())
    .filter((item) => item.name && item.description)
    .sort((a, b) => a.module.localeCompare(b.module) || a.section.localeCompare(b.section) || a.name.localeCompare(b.name))
    .map((item, index) => ({ ...item, id: `${slugify(item.name)}-${slugify(item.section)}-${index + 1}` }));
}

function ensureEveryModule(items) {
  const present = new Set(items.map((item) => item.module));
  const next = [...items];
  for (const module of requiredModules) {
    if (present.has(module)) continue;
    const name = moduleLabels[module];
    const sourceSeenAt = new Date().toISOString();
    next.push({
      id: `${module}-placeholder`,
      name,
      category: "Generated",
      module,
      source: "merged",
      description: `${name} training lane placeholder until source items are available.`,
      components: ["review category", "server language", "guest fit"],
      price: "",
      priceText: "N/A",
      modifiers: [],
      visualDescription: `${name} cards focus on recognition, selling points, and quick service recall.`,
      easySell: `Use this lane to practice concise ${name.toLowerCase()} recommendations.`,
      winePairing: "Use guest preference and course pacing.",
      dietaryFlags: [],
      availability: "training-placeholder",
      section: "Generated",
      sourceUrls: [],
      sourceSeenAt,
      lastReviewedAt: sourceSeenAt,
      sourceUpdatedAt: sourceSeenAt,
    });
  }
  return next;
}

function writeOutput(items, inputs) {
  const generatedAt = new Date().toISOString();
  const header = `/* AUTO-GENERATED FILE. DO NOT EDIT.
 * Run: npm run data:build
 */`;
  const sourceSummary = inputs.map((x) => ({ source: x.source, path: x.path, exists: x.exists }));
  const body = `import type { TrainingItem } from "./types";

export const MENU_DATA_GENERATED_AT = ${JSON.stringify(generatedAt)} as const;
export const MENU_DATA_SOURCES = ${JSON.stringify(sourceSummary, null, 2)} as const;
export const trainingItems = ${JSON.stringify(items, null, 2)} as const satisfies readonly TrainingItem[];
`;
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, `${header}\n\n${body}`, "utf8");
}

function main() {
  const loaded = Object.fromEntries(
    sourceFiles.map(({ key, file }) => {
      const value = readJsonIfExists(file);
      return [
        key,
        {
          key,
          file,
          exists: Boolean(value),
          path: path.join("data", "raw", file),
          data: value?.data ?? null,
        },
      ];
    }),
  );

  const pdfPriceMap = buildPdfPriceMap(loaded.pdf.data);
  const siteItems = loaded.site.data ? normalizeSite(loaded.site.data, pdfPriceMap) : [];
  const siteNames = new Set(siteItems.map((item) => normalizeName(item.name)));
  const pdfItems = loaded.pdf.data ? normalizePdfOnly(loaded.pdf.data, siteNames) : [];
  const toastItems = loaded.toast.data ? normalizeToast(loaded.toast.data) : [];
  const merged = ensureEveryModule(mergeItems([...siteItems, ...pdfItems, ...toastItems]));

  writeOutput(
    merged,
    sourceFiles.map(({ key, file }) => ({
      source: key,
      path: path.join("data", "raw", file),
      exists: loaded[key].exists,
    })),
  );

  const counts = merged.reduce((acc, item) => {
    acc[item.module] = (acc[item.module] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`Generated ${merged.length} training items.`);
  console.log(JSON.stringify(counts, null, 2));
}

main();
