import type { EventQuestion, EventReply, QuestionsBody } from "../api";

// The API has the same limits.
export const LABEL_MAX = 200;
export const OPTION_MAX = 100;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 20;
export const QUESTIONS_MAX = 20;

export const TOO_FEW_OPTIONS = "Add two options or more.";

/** One question in the form. A new question or option has no ID, so `key` names it. */
export type QuestionValues = {
  key: string;
  id: string | null;
  kind: "text" | "choice";
  label: string;
  required: boolean;
  options: { key: string; id: string | null; label: string }[];
};

export function questionValues(questions: EventQuestion[]): QuestionValues[] {
  return questions.map((question) => ({
    ...question,
    key: question.id,
    options: question.options.map((option) => ({ ...option, key: option.id })),
  }));
}

export function newOption(): QuestionValues["options"][number] {
  return { key: crypto.randomUUID(), id: null, label: "" };
}

export function newQuestion(kind: "text" | "choice"): QuestionValues {
  return {
    key: crypto.randomUUID(),
    id: null,
    kind,
    label: "",
    required: false,
    options: kind === "choice" ? [newOption(), newOption()] : [],
  };
}

export function toQuestionsBody(values: QuestionValues[]): QuestionsBody {
  return {
    questions: values.map(({ id, kind, label, required, options }) => ({
      id,
      kind,
      label,
      required,
      options: kind === "choice" ? options.map(({ id, label }) => ({ id, label })) : [],
    })),
  };
}

/**
 * The errors, by the `key` of a question or of an option. A question has one place for an
 * error, so `TOO_FEW_OPTIONS` shows only after the question has a text.
 */
export function questionErrors(values: QuestionValues[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const question of values) {
    if (question.label.trim() === "") errors[question.key] = "Enter a question.";
    if (question.kind !== "choice") continue;
    if (question.options.length < OPTIONS_MIN) errors[question.key] ??= TOO_FEW_OPTIONS;
    const seen = new Set<string>();
    for (const option of question.options) {
      // The API compares the options in the same way.
      const label = option.label.trim().toLowerCase();
      if (label === "") errors[option.key] = "Enter an option.";
      else if (seen.has(label)) errors[option.key] = "Two options are the same.";
      seen.add(label);
    }
  }
  return errors;
}

/** The number of answers that a save deletes. */
export function answersLost(
  before: EventQuestion[],
  after: QuestionValues[],
  replies: EventReply[],
): number {
  const kept = new Map(after.map((question) => [question.id, question]));
  let lost = 0;
  for (const question of before) {
    const next = kept.get(question.id);
    const options = new Set(next?.options.map(({ id }) => id));
    for (const { answers } of replies) {
      const answer = answers[question.id];
      if (answer === undefined) continue;
      // The answer to a choice is the ID of an option.
      if (!next || (question.kind === "choice" && !options.has(answer))) lost += 1;
    }
  }
  return lost;
}

/** The body as one text. Two forms with the same text save the same questions. */
export const bodyText = (values: QuestionValues[]) => JSON.stringify(toQuestionsBody(values));

/** Compares the IDs, the order, the types, the texts, the options and `required`. */
export function sameQuestions(a: EventQuestion[], b: EventQuestion[]): boolean {
  return bodyText(questionValues(a)) === bodyText(questionValues(b));
}

export type SavePlan =
  | { kind: "missing" }
  | { kind: "changed" }
  | { kind: "ask"; lost: number }
  | { kind: "save" };

/**
 * What a save does. A save replaces the full list of questions, so it must not start from
 * old questions. `fresh` and `replies` come from the API immediately before the save.
 */
export function savePlan(
  /** The questions that the form started from. */
  base: EventQuestion[],
  values: QuestionValues[],
  /** `undefined` if the event is not there. */
  fresh: EventQuestion[] | undefined,
  replies: EventReply[],
  /** The number of lost answers that the couple accepted. */
  accepted: number,
): SavePlan {
  if (!fresh) return { kind: "missing" };
  if (!sameQuestions(base, fresh)) return { kind: "changed" };
  const lost = answersLost(fresh, values, replies);
  return lost > accepted ? { kind: "ask", lost } : { kind: "save" };
}

export const lostQuestion = (lost: number) =>
  `This deletes ${lost} ${lost === 1 ? "answer" : "answers"}. Save?`;
