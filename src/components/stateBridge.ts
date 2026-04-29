import { useMemo, useState } from "react";
import type { QuizMode, QuizQuestion } from "../lib/quizEngine";
import { checkQuizAnswer, generateQuizQuestion } from "../lib/quizEngine";
import {
  applyQuizResult,
  createEmptyProgressState,
  loadProgressState,
  saveProgressState,
  type ProgressState,
} from "../state/progressState";
import type { TrainingItem } from "../data/types";

type StartLessonInput = {
  moduleIds: string[];
  lessonId: string;
  items: TrainingItem[];
};

export interface LessonFeedback {
  isCorrect: boolean;
  correctAnswer: string;
}

interface UseTrainingBridgeResult {
  xp: number;
  streak: number;
  lessonsDone: number;
  masteryByModule: Record<string, number>;
  activeQuestion: QuizQuestion | null;
  lessonFeedback: LessonFeedback | null;
  launchLesson: (payload: StartLessonInput) => void;
  submitAnswer: (answer: string) => void;
  continueLesson: () => void;
}

interface ActiveLessonSession extends StartLessonInput {
  questionIndex: number;
}

const SERVICE_MODE_SEQUENCE: QuizMode[] = [
  "description-matching",
  "components-matching",
  "price-recall",
  "visual-recognition",
  "easy-sell-fill-in",
];

function getModeFromLesson(lessonId: string, moduleIds: string[], questionIndex: number): QuizMode {
  if (lessonId === "mixed-review") {
    return "mixed-review";
  }
  if (moduleIds.some((moduleId) => moduleId.startsWith("wine"))) {
    return questionIndex % 2 === 0 ? "wine-pairing" : "price-recall";
  }
  const sequenceIndex = questionIndex % SERVICE_MODE_SEQUENCE.length;
  return SERVICE_MODE_SEQUENCE[sequenceIndex];
}

function deriveMasteryByModule(
  items: TrainingItem[],
  state: ProgressState,
): Record<string, number> {
  const grouped: Record<string, { total: number; count: number }> = {};

  for (const item of items) {
    const progress = state.items[item.id];
    if (!progress) {
      continue;
    }

    const bucket = grouped[item.module] ?? { total: 0, count: 0 };
    bucket.total += progress.mastery;
    bucket.count += 1;
    grouped[item.module] = bucket;
  }

  const result: Record<string, number> = {};
  for (const [moduleId, summary] of Object.entries(grouped)) {
    if (summary.count <= 0) {
      continue;
    }
    result[moduleId] = Number((summary.total / summary.count).toFixed(3));
  }

  return result;
}

export function useTrainingBridge(allItems: TrainingItem[]): UseTrainingBridgeResult {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgressState());
  const [activeLesson, setActiveLesson] = useState<ActiveLessonSession | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<QuizQuestion | null>(null);
  const [lessonFeedback, setLessonFeedback] = useState<LessonFeedback | null>(null);

  const masteryByModule = useMemo(
    () => deriveMasteryByModule(allItems, progress),
    [allItems, progress],
  );

  const buildQuestion = (session: ActiveLessonSession, state: ProgressState): QuizQuestion => {
    const scopedItems = session.items.length > 0 ? session.items : allItems;
    const mode = getModeFromLesson(session.lessonId, session.moduleIds, session.questionIndex);
    const seed = `${session.lessonId}:${session.questionIndex}:${state.totalAnswered}`;
    return generateQuizQuestion(scopedItems, mode, seed);
  };

  const launchLesson = (payload: StartLessonInput): void => {
    const scopedItems = payload.items.length > 0 ? payload.items : allItems;
    if (scopedItems.length === 0) {
      return;
    }

    const session: ActiveLessonSession = {
      ...payload,
      items: scopedItems,
      questionIndex: 0,
    };
    setActiveLesson(session);
    setActiveQuestion(buildQuestion(session, progress));
    setLessonFeedback(null);
  };

  const submitAnswer = (answer: string): void => {
    if (!activeQuestion) {
      return;
    }

    const isCorrect = checkQuizAnswer(activeQuestion, answer);

    const next = applyQuizResult(
      progress ?? createEmptyProgressState(),
      {
        itemId: activeQuestion.itemId,
        isCorrect,
      },
    );
    setProgress(next);
    saveProgressState(next);
    setLessonFeedback({
      isCorrect,
      correctAnswer: activeQuestion.correctAnswer,
    });
  };

  const continueLesson = (): void => {
    if (!activeLesson) {
      return;
    }

    const nextSession = {
      ...activeLesson,
      questionIndex: activeLesson.questionIndex + 1,
    };
    setActiveLesson(nextSession);
    setActiveQuestion(buildQuestion(nextSession, progress));
    setLessonFeedback(null);
  };

  return {
    xp: progress.xp,
    streak: progress.currentStreak,
    lessonsDone: progress.totalAnswered,
    masteryByModule,
    activeQuestion,
    lessonFeedback,
    launchLesson,
    submitAnswer,
    continueLesson,
  };
}
