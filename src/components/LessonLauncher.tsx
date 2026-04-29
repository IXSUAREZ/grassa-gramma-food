import { CirclePlay, Flame, Sparkles, Trophy } from "lucide-react";
import { useState } from "react";
import type { QuizQuestion } from "../lib/quizEngine";
import type { LessonFeedback } from "./stateBridge";
import type { ModuleCardDefinition } from "./ModuleMap";

interface LessonLauncherProps {
  selectedModule: ModuleCardDefinition;
  mastery: number;
  itemCount: number;
  xp: number;
  streak: number;
  lessonsDone: number;
  question: QuizQuestion | null;
  feedback: LessonFeedback | null;
  onLaunchLesson: () => void;
  onSubmitAnswer: (answer: string) => void;
  onNextQuestion: () => void;
}

function toMastery(value: number): string {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

export function LessonLauncher({
  selectedModule,
  mastery,
  itemCount,
  xp,
  streak,
  lessonsDone,
  question,
  feedback,
  onLaunchLesson,
  onSubmitAnswer,
  onNextQuestion,
}: LessonLauncherProps) {
  const Icon = selectedModule.icon;
  const [textAnswer, setTextAnswer] = useState("");

  const handleSubmit = (answer: string) => {
    if (feedback) return;
    onSubmitAnswer(answer);
    setTextAnswer("");
  };

  return (
    <section className="surface launcher-surface" aria-label="Lesson launcher">
      <div className="launcher-header">
        <div className="launcher-badge">
          <Icon size={18} />
          <span>{selectedModule.title}</span>
        </div>
        <h2>Lesson Launcher</h2>
        <p>{selectedModule.subtitle}</p>
      </div>

      <div className="launcher-stats">
        <div>
          <Sparkles size={16} />
          <span>{toMastery(mastery)} mastery</span>
        </div>
        <div>
          <Trophy size={16} />
          <span>{xp} XP</span>
        </div>
        <div>
          <Flame size={16} />
          <span>{streak} streak</span>
        </div>
      </div>

      <div className="launcher-meta">
        <span>{itemCount} items in this lane</span>
        <span>{lessonsDone} lessons completed</span>
      </div>

      {!question ? (
        <button type="button" className="launch-button" onClick={onLaunchLesson}>
          <CirclePlay size={18} />
          <span>Start Lesson</span>
        </button>
      ) : (
        <div className="quiz-panel" aria-live="polite">
          <div className="quiz-mode">{question.mode.replace(/-/g, " ")}</div>
          <h3>{question.prompt}</h3>

          {question.answerType === "choice" && question.options ? (
            <div className="answer-grid">
              {question.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="answer-option"
                  disabled={Boolean(feedback)}
                  onClick={() => handleSubmit(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <form
              className="text-answer-form"
              onSubmit={(event) => {
                event.preventDefault();
                handleSubmit(textAnswer);
              }}
            >
              <textarea
                value={textAnswer}
                onChange={(event) => setTextAnswer(event.target.value)}
                placeholder="Type the sell line or key phrase..."
                disabled={Boolean(feedback)}
              />
              <button type="submit" disabled={Boolean(feedback) || !textAnswer.trim()}>
                Check
              </button>
            </form>
          )}

          {feedback ? (
            <div className={`answer-feedback ${feedback.isCorrect ? "is-correct" : "is-wrong"}`}>
              <strong>{feedback.isCorrect ? "Correct" : "Review this one"}</strong>
              <span>{feedback.correctAnswer}</span>
              <button type="button" onClick={onNextQuestion}>
                Next Question
              </button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
