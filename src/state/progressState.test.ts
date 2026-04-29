import { describe, expect, it } from "vitest";

import {
  applyQuizResult,
  createEmptyProgressState,
  scoreMastery,
  selectWeakItems,
} from "./progressState";

describe("scoreMastery", () => {
  it("rewards higher accuracy and short correct streaks", () => {
    const low = scoreMastery({ attempts: 5, correct: 2, consecutiveCorrect: 0 });
    const high = scoreMastery({ attempts: 5, correct: 5, consecutiveCorrect: 3 });
    expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThanOrEqual(1);
  });
});

describe("applyQuizResult streak behavior", () => {
  it("keeps same-day streak unchanged and increments next day", () => {
    let state = createEmptyProgressState();

    state = applyQuizResult(state, {
      itemId: "item-1",
      isCorrect: true,
      answeredAt: "2026-04-25T12:00:00.000Z",
    });
    expect(state.currentStreak).toBe(1);

    state = applyQuizResult(state, {
      itemId: "item-1",
      isCorrect: true,
      answeredAt: "2026-04-25T16:30:00.000Z",
    });
    expect(state.currentStreak).toBe(1);

    state = applyQuizResult(state, {
      itemId: "item-1",
      isCorrect: true,
      answeredAt: "2026-04-26T08:00:00.000Z",
    });
    expect(state.currentStreak).toBe(2);
    expect(state.bestStreak).toBe(2);
  });

  it("resets streak after a skipped day", () => {
    let state = createEmptyProgressState();
    state = applyQuizResult(state, {
      itemId: "item-2",
      isCorrect: true,
      answeredAt: "2026-04-20T09:00:00.000Z",
    });
    state = applyQuizResult(state, {
      itemId: "item-2",
      isCorrect: false,
      answeredAt: "2026-04-23T09:00:00.000Z",
    });
    expect(state.currentStreak).toBe(1);
  });
});

describe("weak item queue", () => {
  it("prioritizes lower-mastery items", () => {
    let state = createEmptyProgressState();

    state = applyQuizResult(state, { itemId: "strong", isCorrect: true, answeredAt: "2026-04-20T10:00:00.000Z" });
    state = applyQuizResult(state, { itemId: "strong", isCorrect: true, answeredAt: "2026-04-21T10:00:00.000Z" });

    state = applyQuizResult(state, { itemId: "weak", isCorrect: false, answeredAt: "2026-04-22T10:00:00.000Z" });
    state = applyQuizResult(state, { itemId: "weak", isCorrect: false, answeredAt: "2026-04-22T10:10:00.000Z" });

    const ranked = selectWeakItems(state.items, 2);
    expect(ranked[0]).toBe("weak");
  });
});
