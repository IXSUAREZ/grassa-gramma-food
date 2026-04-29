export const MENU_MODULES = [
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
] as const;

export type MenuModule = (typeof MENU_MODULES)[number];

export type TrainingSource = "site" | "pdf" | "toast" | "merged";

export interface TrainingItem {
  id: string;
  name: string;
  category: string;
  module: MenuModule;
  source: TrainingSource;
  description: string;
  components: string[];
  price: string;
  priceText: string;
  modifiers: string[];
  image?: string;
  visualDescription: string;
  easySell: string;
  winePairing: string;
  dietaryFlags: string[];
  availability: string;
  section: string;
  sourceUrls: string[];
  sourceSeenAt: string;
  lastReviewedAt: string;
  sourceUpdatedAt: string;
}
