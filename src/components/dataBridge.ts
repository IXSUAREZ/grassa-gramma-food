import type { TrainingItem } from "../data/types";

type UnknownExportMap = Record<string, unknown>;

const menuModuleEntries = import.meta.glob("../data/menu.ts", { eager: true });

const itemExportNames = [
  "TRAINING_ITEMS",
  "trainingItems",
  "MENU_ITEMS",
  "menuItems",
  "items",
  "MENU_DATA",
  "menuData",
] as const;

function coerceItems(value: unknown): TrainingItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is TrainingItem => {
    if (!item || typeof item !== "object") {
      return false;
    }
    const candidate = item as Partial<TrainingItem>;
    return (
      typeof candidate.id === "string" &&
      typeof candidate.name === "string" &&
      typeof candidate.module === "string" &&
      typeof candidate.section === "string"
    );
  });
}

function resolveMenuItemsFromExports(exportsObject: UnknownExportMap): TrainingItem[] {
  for (const key of itemExportNames) {
    if (key in exportsObject) {
      const items = coerceItems(exportsObject[key]);
      if (items.length > 0) {
        return items;
      }
    }
  }

  for (const exportValue of Object.values(exportsObject)) {
    const items = coerceItems(exportValue);
    if (items.length > 0) {
      return items;
    }
  }

  return [];
}

export function loadTrainingItems(): TrainingItem[] {
  const entries = Object.values(menuModuleEntries) as UnknownExportMap[];

  for (const entry of entries) {
    const items = resolveMenuItemsFromExports(entry);
    if (items.length > 0) {
      return items;
    }
  }

  return [];
}
