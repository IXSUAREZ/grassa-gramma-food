import type { LucideIcon } from "lucide-react";
import {
  Beer,
  BookOpenText,
  CircleEllipsis,
  CookingPot,
  CupSoda,
  GlassWater,
  Grape,
  Martini,
  Salad,
  Soup,
  UtensilsCrossed,
} from "lucide-react";
import type { MenuModule } from "../data/types";

export interface ModuleCardDefinition {
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  lessons: MenuModule[];
}

export const MODULE_CARD_DEFINITIONS: ModuleCardDefinition[] = [
  {
    id: "appetizers",
    title: "Appetizers",
    subtitle: "Hot and cold openers",
    icon: Soup,
    lessons: ["dinner-antipasti"],
  },
  {
    id: "starters",
    title: "Starters",
    subtitle: "First course pacing",
    icon: UtensilsCrossed,
    lessons: ["dinner-antipasti"],
  },
  {
    id: "salads",
    title: "Salads",
    subtitle: "Greens and add-ons",
    icon: Salad,
    lessons: ["dinner-salad"],
  },
  {
    id: "pasta",
    title: "Pasta",
    subtitle: "Sauce, shape, and story",
    icon: CookingPot,
    lessons: ["dinner-pasta"],
  },
  {
    id: "entrees",
    title: "Entrees",
    subtitle: "Main dish confidence",
    icon: BookOpenText,
    lessons: ["dinner-entree"],
  },
  {
    id: "sides",
    title: "Sides",
    subtitle: "Shareables and pairings",
    icon: GlassWater,
    lessons: ["dinner-side", "dinner-dessert"],
  },
  {
    id: "cocktails",
    title: "Cocktails",
    subtitle: "Signature drink calls",
    icon: Martini,
    lessons: ["cocktails"],
  },
  {
    id: "wine",
    title: "Wine",
    subtitle: "Bottle and by-the-glass",
    icon: Grape,
    lessons: ["wine-bottle", "wine-glass"],
  },
  {
    id: "liquor",
    title: "Liquor",
    subtitle: "Spirits and pours",
    icon: CupSoda,
    lessons: ["liquor"],
  },
  {
    id: "beer",
    title: "Beer",
    subtitle: "Drafts and can list",
    icon: Beer,
    lessons: ["beer"],
  },
  {
    id: "mixed-review",
    title: "Mixed Review",
    subtitle: "Cross-category recall",
    icon: CircleEllipsis,
    lessons: ["mixed-review"],
  },
];
