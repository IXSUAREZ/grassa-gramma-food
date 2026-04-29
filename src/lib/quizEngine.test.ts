import { describe, expect, it } from "vitest";

import type { TrainingItem } from "../data/types";
import { checkQuizAnswer, generateQuizQuestion } from "./quizEngine";

function makeItem(item: Pick<TrainingItem, "id" | "name" | "module" | "section" | "description" | "priceText" | "components" | "visualDescription" | "easySell" | "winePairing">): TrainingItem {
  return {
    ...item,
    category: item.section,
    price: item.priceText,
    modifiers: [],
    dietaryFlags: [],
    availability: "available",
    source: "site",
    sourceUrls: ["https://example.test/menu"],
    sourceSeenAt: "2026-04-28",
    lastReviewedAt: "2026-04-28",
    sourceUpdatedAt: "2026-04-28",
  };
}

const ITEMS: TrainingItem[] = [
  makeItem({
    id: "item-1",
    name: "Cacio e Pepe",
    module: "dinner-pasta",
    section: "Pasta",
    description: "Black pepper, pecorino romano, and tonnarelli.",
    priceText: "$24",
    components: ["tonnarelli", "pecorino romano", "black pepper"],
    visualDescription: "Pale pasta nest with heavy cracked pepper.",
    easySell: "Classic Roman pasta with a sharp pecorino bite.",
    winePairing: "Vermentino",
  }),
  makeItem({
    id: "item-2",
    name: "Short Rib Agnolotti",
    module: "dinner-pasta",
    section: "Pasta",
    description: "Braised short rib pasta in silky jus.",
    priceText: "$29",
    components: ["short rib", "pasta", "jus"],
    visualDescription: "Pillow pasta in glossy brown sauce.",
    easySell: "Rich and savory, the most comforting pasta on the menu.",
    winePairing: "Barbera",
  }),
  makeItem({
    id: "item-3",
    name: "Chicken Marsala",
    module: "dinner-entree",
    section: "Entree",
    description: "Pan-seared chicken with marsala mushroom sauce.",
    priceText: "$32",
    components: ["chicken breast", "marsala", "mushroom"],
    visualDescription: "Golden chicken cutlet with mushroom glaze.",
    easySell: "A familiar favorite with deeper wine-sauce flavor.",
    winePairing: "Chianti Classico",
  }),
  makeItem({
    id: "item-4",
    name: "Tiramisu",
    module: "dinner-dessert",
    section: "Dessert",
    description: "Mascarpone cream with espresso-soaked ladyfingers.",
    priceText: "$12",
    components: ["mascarpone", "espresso", "ladyfingers"],
    visualDescription: "Dusty cocoa top with layered cream and cake.",
    easySell: "Creamy, coffee-forward, and not too sweet.",
    winePairing: "Vin Santo",
  }),
];

describe("generateQuizQuestion", () => {
  it("is deterministic for the same mode and seed", () => {
    const q1 = generateQuizQuestion(ITEMS, "description-matching", "seed-1");
    const q2 = generateQuizQuestion(ITEMS, "description-matching", "seed-1");
    expect(q2).toEqual(q1);
  });

  it("builds text-input questions for easy-sell fill-in", () => {
    const question = generateQuizQuestion(ITEMS, "easy-sell-fill-in", "seed-7");
    expect(question.answerType).toBe("text");
    expect(question.correctAnswer.length).toBeGreaterThan(0);
    expect(question.options).toBeUndefined();
  });
});

describe("checkQuizAnswer", () => {
  it("accepts case-insensitive choice answers", () => {
    const question = generateQuizQuestion(ITEMS, "price-recall", "seed-2");
    expect(checkQuizAnswer(question, question.correctAnswer.toUpperCase())).toBe(true);
  });

  it("accepts normalized partial text answers for easy-sell fill-in", () => {
    const question = generateQuizQuestion(ITEMS, "easy-sell-fill-in", "seed-8");
    const partial = question.correctAnswer.split(" ").slice(0, 4).join(" ");
    expect(checkQuizAnswer(question, partial)).toBe(true);
  });
});
