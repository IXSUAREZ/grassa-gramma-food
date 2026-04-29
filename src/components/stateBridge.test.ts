import { describe, expect, it } from "vitest";

import type { TrainingItem } from "../data/types";
import { createEmptyProgressState } from "../state/progressState";
import { deriveMasteryByModule } from "./stateBridge";

function makeItem(id: string, module: TrainingItem["module"]): TrainingItem {
  return {
    id,
    name: id,
    category: "Dinner",
    module,
    source: "site",
    description: "Test item",
    components: ["test component"],
    price: "$1",
    priceText: "$1",
    modifiers: [],
    visualDescription: "Test visual",
    easySell: "Test sell line",
    winePairing: "Test pairing",
    dietaryFlags: [],
    availability: "available",
    section: "Dinner",
    sourceUrls: ["https://example.test/menu"],
    sourceSeenAt: "2026-04-28",
    lastReviewedAt: "2026-04-28",
    sourceUpdatedAt: "2026-04-28",
  };
}

describe("deriveMasteryByModule", () => {
  it("keeps unattempted lane items in the mastery denominator", () => {
    const state = createEmptyProgressState();
    state.items["answered-item"] = {
      itemId: "answered-item",
      attempts: 1,
      correct: 1,
      consecutiveCorrect: 1,
      mastery: 0.9,
    };

    const laneItems = [
      makeItem("answered-item", "dinner-antipasti"),
      ...Array.from({ length: 19 }, (_, index) =>
        makeItem(`unattempted-item-${index + 1}`, "dinner-antipasti"),
      ),
    ];

    const mastery = deriveMasteryByModule(
      laneItems,
      state,
    );

    expect(mastery["dinner-antipasti"]).toBe(0.045);
  });
});
