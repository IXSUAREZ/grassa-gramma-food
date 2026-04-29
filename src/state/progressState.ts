export const PROGRESS_STORAGE_KEY = "grassa-gramma-progress-v1";
export const MASTERY_TARGET = 0.85;

export interface ItemProgress {
  itemId: string;
  attempts: number;
  correct: number;
  consecutiveCorrect: number;
  mastery: number;
  lastSeenAt?: string;
}

export interface ProgressState {
  xp: number;
  currentStreak: number;
  bestStreak: number;
  lastActiveDate?: string;
  totalAnswered: number;
  totalCorrect: number;
  items: Record<string, ItemProgress>;
  weakItemQueue: string[];
}

export interface QuizResultInput {
  itemId: string;
  isCorrect: boolean;
  answeredAt?: string;
}

export function createEmptyProgressState(): ProgressState {
  return {
    xp: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    items: {},
    weakItemQueue: [],
  };
}

export function deriveDateOnly(input: string): string {
  const date = new Date(input);
  if (Number.isNaN(date.valueOf())) return input.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function deriveNextStreak(lastActiveDate: string | undefined, nextDate: string): number {
  if (!lastActiveDate) return 1;
  if (lastActiveDate === nextDate) return 0;

  const prev = new Date(`${lastActiveDate}T00:00:00.000Z`);
  const next = new Date(`${nextDate}T00:00:00.000Z`);
  const diffDays = Math.round((next.valueOf() - prev.valueOf()) / 86400000);
  return diffDays === 1 ? 1 : -1;
}

export function scoreMastery(item: Pick<ItemProgress, "attempts" | "correct" | "consecutiveCorrect">): number {
  if (item.attempts <= 0) return 0;
  const accuracy = item.correct / item.attempts;
  const streakBonus = Math.min(item.consecutiveCorrect, 5) * 0.05;
  const score = accuracy * 0.85 + streakBonus;
  return Math.max(0, Math.min(1, Number(score.toFixed(3))));
}

function getXpDelta(isCorrect: boolean): number {
  return isCorrect ? 15 : 3;
}

export function selectWeakItems(items: Record<string, ItemProgress>, limit = 15): string[] {
  const ranked = Object.values(items)
    .filter((item) => item.attempts > 0 && item.mastery < MASTERY_TARGET)
    .sort((a, b) => {
      if (a.mastery !== b.mastery) return a.mastery - b.mastery;
      if (a.consecutiveCorrect !== b.consecutiveCorrect) return a.consecutiveCorrect - b.consecutiveCorrect;
      if ((a.lastSeenAt ?? "") !== (b.lastSeenAt ?? "")) return (a.lastSeenAt ?? "").localeCompare(b.lastSeenAt ?? "");
      return a.itemId.localeCompare(b.itemId);
    });
  return ranked.slice(0, Math.max(0, limit)).map((item) => item.itemId);
}

export function applyQuizResult(state: ProgressState, input: QuizResultInput): ProgressState {
  const answerDate = deriveDateOnly(input.answeredAt ?? new Date().toISOString());
  const streakFlag = deriveNextStreak(state.lastActiveDate, answerDate);

  const nextCurrentStreak =
    streakFlag === 0 ? state.currentStreak : streakFlag === 1 ? state.currentStreak + 1 : 1;

  const prevItem = state.items[input.itemId] ?? {
    itemId: input.itemId,
    attempts: 0,
    correct: 0,
    consecutiveCorrect: 0,
    mastery: 0,
  };

  const nextItem: ItemProgress = {
    ...prevItem,
    attempts: prevItem.attempts + 1,
    correct: prevItem.correct + (input.isCorrect ? 1 : 0),
    consecutiveCorrect: input.isCorrect ? prevItem.consecutiveCorrect + 1 : 0,
    lastSeenAt: answerDate,
  };
  nextItem.mastery = scoreMastery(nextItem);

  const nextItems = { ...state.items, [input.itemId]: nextItem };
  const nextState: ProgressState = {
    ...state,
    xp: state.xp + getXpDelta(input.isCorrect),
    currentStreak: nextCurrentStreak,
    bestStreak: Math.max(state.bestStreak, nextCurrentStreak),
    lastActiveDate: answerDate,
    totalAnswered: state.totalAnswered + 1,
    totalCorrect: state.totalCorrect + (input.isCorrect ? 1 : 0),
    items: nextItems,
  };
  nextState.weakItemQueue = selectWeakItems(nextItems, 15);
  return nextState;
}

type LocalStorageLike = Pick<Storage, "getItem" | "setItem">;

export function loadProgressState(storage: LocalStorageLike | undefined = globalThis.localStorage): ProgressState {
  if (!storage) return createEmptyProgressState();
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyProgressState();
    const parsed = JSON.parse(raw) as ProgressState;
    return {
      ...createEmptyProgressState(),
      ...parsed,
      items: parsed.items ?? {},
      weakItemQueue: parsed.weakItemQueue ?? [],
    };
  } catch {
    return createEmptyProgressState();
  }
}

export function saveProgressState(
  state: ProgressState,
  storage: LocalStorageLike | undefined = globalThis.localStorage,
): void {
  if (!storage) return;
  storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
}
