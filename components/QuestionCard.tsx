"use client";

interface QuestionCardProps {
  exercise: {
    question: string;
    questionEn: string;
    type: "mcq" | "tf";
    options: { label: string; text: string }[];
    answer: string;
    proof: string;
  };
  index: number;
  userAns: string;
  checked: boolean[];
  answers: Record<number, string>;
  setAnswers: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  checkAnswer: (i: number) => void;
  isCorrect: (i: number) => boolean;
  showQuestionTranslations: boolean;
  trueLabel: string;
  falseLabel: string;
}

export function QuestionCard({
  exercise,
  index,
  userAns,
  checked,
  answers,
  setAnswers,
  checkAnswer,
  isCorrect,
  showQuestionTranslations,
  trueLabel,
  falseLabel,
}: QuestionCardProps) {
  const isCorrectResult = checked[index] ? isCorrect(index) : null;

  return (
    <div key={index} className="rounded-xl border-[1.5px] border-ink bg-surface p-3 space-y-2">
      <p className="text-sm font-medium">{index + 1}. {exercise.question}</p>
      {showQuestionTranslations && exercise.questionEn && (
        <p className="text-xs text-ink-soft">{exercise.questionEn}</p>
      )}

      {exercise.type === "mcq" ? (
        <div className="space-y-1">
          {exercise.options.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                if (!checked[index]) {
                  setAnswers((prev: Record<number, string>) => ({ ...prev, [index]: opt.label }));
                }
              }}
              className={`w-full rounded-lg border-[1.5px] border-ink px-3 py-2 text-left text-sm min-h-[44px] transition-colors ${
                checked[index]
                  ? opt.label === exercise.answer
                    ? "bg-mint/30 border-mint-deep"
                    : opt.label === userAns
                      ? "bg-coral/20 border-coral-deep"
                      : "bg-surface"
                  : userAns === opt.label
                    ? "bg-ink/10"
                    : "bg-surface hover:bg-ink/5"
              }`}
            >
              <span className="font-bold mr-2">{opt.label}.</span> {opt.text}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex gap-2">
          {[trueLabel, falseLabel].map((label) => {
            const val = label === trueLabel ? "true" : "false";
            const correctVal = exercise.answer
              .toLowerCase()
              .includes("richtig") || exercise.answer.toLowerCase().includes("true") || exercise.answer.toLowerCase().includes("vrai") || exercise.answer.toLowerCase().includes("verdadero") || exercise.answer.toLowerCase().includes("vero")
              ? "true"
              : "false";
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (!checked[index]) {
                    setAnswers((prev: Record<number, string>) => ({ ...prev, [index]: val }));
                  }
                }}
                className={`flex-1 rounded-lg border-[1.5px] border-ink px-3 py-2 text-sm font-semibold min-h-[44px] transition-colors ${
                  checked[index]
                    ? val === correctVal
                      ? "bg-mint/30 border-mint-deep"
                      : val === (answers[index] ?? "")
                        ? "bg-coral/20 border-coral-deep"
                        : "bg-surface"
                    : (answers[index] ?? "") === val
                      ? "bg-ink/10"
                      : "bg-surface hover:bg-ink/5"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className="btn min-h-[44px] btn-secondary btn-sm"
        onClick={() => checkAnswer(index)}
        disabled={checked[index] || !(userAns ?? "").trim()}
      >
        Check
      </button>

      {checked[index] ? (
        <div className={`text-xs ${isCorrectResult ? "text-mint-deep" : "text-coral-deep"}`}>
          <p className="font-semibold">{isCorrectResult ? "Correct!" : "Not quite."}</p>
          {!isCorrectResult && <p>Answer: {exercise.answer}</p>}
          {exercise.proof && (
            <p className="mt-1 text-ink-soft italic">Proof: &ldquo;{exercise.proof}&rdquo;</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

