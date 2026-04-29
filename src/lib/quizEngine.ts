import type { TrainingItem } from "../data/types";

export const QUIZ_MODES = [
  "description-matching",
  "components-matching",
  "price-recall",
  "visual-recognition",
  "easy-sell-fill-in",
  "wine-pairing",
  "mixed-review",
] as const;

export type QuizMode = (typeof QUIZ_MODES)[number];

export interface QuizQuestion {
  mode: QuizMode;
  itemId: string;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  answerType: "choice" | "text";
}

const BASE_MODES: QuizMode[] = [
  "description-matching",
  "components-matching",
  "price-recall",
  "visual-recognition",
  "easy-sell-fill-in",
  "wine-pairing",
];

function clampIndex(idx: number, length: number): number {
  if (length <= 0) return 0;
  return ((idx % length) + length) % length;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDeterministicIndices(
  items: TrainingItem[],
  count: number,
  seedKey: string,
  excludeId?: string,
): number[] {
  if (items.length === 0 || count <= 0) return [];
  const ranked = items
    .map((item, idx) => ({ idx, score: hashString(`${seedKey}:${item.id}`) }))
    .sort((a, b) => (a.score === b.score ? a.idx - b.idx : a.score - b.score))
    .map((entry) => entry.idx)
    .filter((idx) => items[idx].id !== excludeId);
  return ranked.slice(0, Math.min(count, ranked.length));
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function buildChoiceQuestion(
  mode: QuizMode,
  target: TrainingItem,
  distractors: TrainingItem[],
): QuizQuestion {
  if (mode === "description-matching") {
    return {
      mode,
      itemId: target.id,
      prompt: target.description,
      options: [target.name, ...distractors.map((item) => item.name)],
      correctAnswer: target.name,
      answerType: "choice",
    };
  }

  if (mode === "components-matching") {
    const toDisplay = (item: TrainingItem) => item.components.join(", ");
    return {
      mode,
      itemId: target.id,
      prompt: `Which component list matches ${target.name}?`,
      options: [toDisplay(target), ...distractors.map(toDisplay)],
      correctAnswer: toDisplay(target),
      answerType: "choice",
    };
  }

  if (mode === "price-recall") {
    return {
      mode,
      itemId: target.id,
      prompt: `What is the listed price for ${target.name}?`,
      options: [target.priceText, ...distractors.map((item) => item.priceText)],
      correctAnswer: target.priceText,
      answerType: "choice",
    };
  }

  if (mode === "visual-recognition") {
    return {
      mode,
      itemId: target.id,
      prompt: target.visualDescription,
      options: [target.name, ...distractors.map((item) => item.name)],
      correctAnswer: target.name,
      answerType: "choice",
    };
  }

  if (mode === "wine-pairing") {
    return {
      mode,
      itemId: target.id,
      prompt: `Select the best pairing for ${target.name}.`,
      options: [target.winePairing, ...distractors.map((item) => item.winePairing)],
      correctAnswer: target.winePairing,
      answerType: "choice",
    };
  }

  return {
    mode: "easy-sell-fill-in",
    itemId: target.id,
    prompt: `Fill in the easy-sell line for ${target.name}.`,
    correctAnswer: target.easySell,
    answerType: "text",
  };
}

function activeMode(mode: QuizMode, seedKey: string): QuizMode {
  if (mode !== "mixed-review") return mode;
  const idx = clampIndex(hashString(`mixed:${seedKey}`), BASE_MODES.length);
  return BASE_MODES[idx];
}

export function generateQuizQuestion(
  items: TrainingItem[],
  mode: QuizMode,
  seed: string | number,
): QuizQuestion {
  if (items.length === 0) {
    throw new Error("Cannot generate a question from an empty item list.");
  }

  const seedKey = String(seed);
  const concreteMode = activeMode(mode, seedKey);
  const targetIdx = clampIndex(hashString(`${concreteMode}:target:${seedKey}`), items.length);
  const target = items[targetIdx];
  const distractorIndices = pickDeterministicIndices(items, 3, `${concreteMode}:distractors:${seedKey}`, target.id);
  const distractors = distractorIndices.map((idx) => items[idx]);
  const question = buildChoiceQuestion(concreteMode, target, distractors);

  if (question.options) {
    question.options = question.options
      .map((option) => ({ option, score: hashString(`${seedKey}:${concreteMode}:${option}`) }))
      .sort((a, b) => (a.score === b.score ? a.option.localeCompare(b.option) : a.score - b.score))
      .map((entry) => entry.option);
  }

  return question;
}

export function checkQuizAnswer(question: QuizQuestion, answer: string): boolean {
  if (!answer) return false;
  if (question.answerType === "choice") {
    return normalizeText(answer) === normalizeText(question.correctAnswer);
  }
  const normalizedAnswer = normalizeText(answer);
  const normalizedExpected = normalizeText(question.correctAnswer);
  return normalizedAnswer === normalizedExpected || normalizedExpected.includes(normalizedAnswer);
}
