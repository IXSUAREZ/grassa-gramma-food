import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const generatedMenuPath = path.join(rootDir, "src", "data", "menu.ts");
const rawDir = path.join(rootDir, "data", "raw");
const staleDays = Number(process.env.MENU_DATA_MAX_AGE_DAYS || 30);

function parseTrainingItemsFromTs(fileContent) {
  const match = fileContent.match(/export const trainingItems = (\[[\s\S]*?\]) as const(?: satisfies readonly TrainingItem\[\])?;/);
  if (!match) return null;
  return JSON.parse(match[1]);
}

function fileAgeInDays(filePath) {
  const stat = fs.statSync(filePath);
  return (Date.now() - stat.mtimeMs) / (1000 * 60 * 60 * 24);
}

function isLocalImageReference(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  if (/^(https?:)?\/\//i.test(value) || value.startsWith("data:")) return false;
  return value.startsWith("/") || value.startsWith("./") || value.startsWith("../") || value.startsWith("public/");
}

function resolveLocalImagePath(imagePath) {
  const cleaned = imagePath.replace(/^\//, "");
  return path.resolve(rootDir, cleaned);
}

function validateRequiredFields(item, idx, errors) {
  const required = [
    "id",
    "name",
    "category",
    "module",
    "source",
    "description",
    "components",
    "priceText",
    "modifiers",
    "visualDescription",
    "easySell",
    "winePairing",
    "dietaryFlags",
    "availability",
    "section",
    "sourceUrls",
    "sourceSeenAt",
    "lastReviewedAt",
    "sourceUpdatedAt",
  ];
  for (const key of required) {
    const value = item[key];
    if (value == null) {
      errors.push(`Item ${idx + 1} (${item.id || "no-id"}) missing required field: ${key}`);
      continue;
    }
    if (typeof value === "string" && !value.trim()) {
      errors.push(`Item ${idx + 1} (${item.id || "no-id"}) has empty required field: ${key}`);
    }
    if (Array.isArray(value) && value.length === 0 && key === "components") {
      errors.push(`Item ${idx + 1} (${item.id || "no-id"}) has empty required list: ${key}`);
    }
  }
}

function main() {
  const errors = [];

  if (!fs.existsSync(generatedMenuPath)) {
    console.error(`Missing generated file: ${generatedMenuPath}. Run npm run data:build first.`);
    process.exit(1);
  }

  const content = fs.readFileSync(generatedMenuPath, "utf8");
  const items = parseTrainingItemsFromTs(content);
  if (!items) {
    console.error("Could not parse trainingItems from src/data/menu.ts");
    process.exit(1);
  }

  const ids = new Set();
  const modules = new Map();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    validateRequiredFields(item, i, errors);

    if (ids.has(item.id)) errors.push(`Duplicate ID detected: ${item.id}`);
    ids.add(item.id);

    if (!item.module || !String(item.module).trim()) {
      errors.push(`Item ${i + 1} (${item.id || "no-id"}) missing module assignment.`);
    } else {
      modules.set(item.module, (modules.get(item.module) || 0) + 1);
    }

    if (isLocalImageReference(item.image)) {
      const imagePath = resolveLocalImagePath(item.image);
      if (!fs.existsSync(imagePath)) {
        errors.push(`Broken local image reference for ${item.id}: ${item.image}`);
      }
    }
  }

  const requiredModules = [
    "dinner-antipasti",
    "dinner-salad",
    "dinner-pasta",
    "dinner-entree",
    "dinner-side",
    "dinner-dessert",
    "cocktails",
    "wine-bottle",
    "wine-glass",
    "liquor",
    "beer",
    "mixed-review",
  ];
  for (const module of requiredModules) {
    if (!modules.get(module)) errors.push(`Empty module assignment: ${module}`);
  }

  const rawCandidates = ["grassa-site-menu.json", "grassa-pdf-prices.json", "toast-menu.json"];
  for (const file of rawCandidates) {
    const full = path.join(rawDir, file);
    if (!fs.existsSync(full)) continue;
    const ageDays = fileAgeInDays(full);
    if (ageDays > staleDays) {
      errors.push(`Stale source date: ${file} is ${ageDays.toFixed(1)} days old (max ${staleDays}).`);
    }
  }

  if (errors.length) {
    console.error("Menu data validation failed:");
    for (const err of errors) console.error(`- ${err}`);
    process.exit(1);
  }

  console.log(`Menu data validation passed (${items.length} items).`);
}

main();
