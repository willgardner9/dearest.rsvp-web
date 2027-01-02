import { describe, expect, it } from "vite-plus/test";
import type { EventQuestion, EventReply } from "../api";
import {
  answersLost,
  lostQuestion,
  newQuestion,
  questionErrors,
  questionValues,
  sameQuestions,
  savePlan,
  toQuestionsBody,
  type QuestionValues,
} from "./questionForm";

const meal: EventQuestion = {
  id: "q1",
  kind: "choice",
  label: "Meal",
  required: true,
  options: [
    { id: "o1", label: "Beef" },
    { id: "o2", label: "Fish" },
  ],
};
const diet: EventQuestion = {
  id: "q2",
  kind: "text",
  label: "Diet",
  required: false,
  options: [],
};
const saved = [meal, diet];

const reply = (guest_id: string, answers: Record<string, string>): EventReply => ({
  guest_id,
  attending: true,
  updated_at: "2027-01-02T10:00:00Z",
  answers,
});
const replies = [reply("g1", { q1: "o1", q2: "Nuts" }), reply("g2", { q1: "o2" })];

// The saved questions with a change of the first question.
const withMeal = (change: Partial<QuestionValues>): QuestionValues[] => {
  const [first, ...rest] = questionValues(saved);
  return [{ ...first, ...change }, ...rest];
};

const option = (key: string, label: string) => ({ key, id: null, label });

describe("questionForm", () => {
  it("a_good_form_has_no_error", () => {
    expect(questionErrors(questionValues(saved))).toEqual({});
    expect(questionErrors([])).toEqual({});
  });

  it("an_empty_question_has_an_error", () => {
    expect(questionErrors(withMeal({ label: "  " }))).toEqual({ q1: "Enter a question." });
  });

  it("an_empty_option_has_an_error", () => {
    const options = [option("a", "Beef"), option("b", " "), option("c", "")];
    expect(questionErrors(withMeal({ options }))).toEqual({
      b: "Enter an option.",
      c: "Enter an option.",
    });
  });

  it("a_choice_needs_two_options", () => {
    expect(questionErrors(withMeal({ options: [option("a", "Beef")] }))).toEqual({
      q1: "Add two options or more.",
    });
  });

  // The question has one place for an error. The text of the question is first.
  it("an_empty_question_shows_before_the_count_of_options", () => {
    expect(questionErrors(withMeal({ label: "", options: [] }))).toEqual({
      q1: "Enter a question.",
    });
  });

  // The API compares the options after it removes spaces, and in lower case.
  it("two_equal_options_have_an_error_on_the_second", () => {
    const options = [option("a", "Beef"), option("b", "beef ")];
    expect(questionErrors(withMeal({ options }))).toEqual({ b: "Two options are the same." });
  });

  it("a_new_choice_starts_with_two_empty_options", () => {
    const question = newQuestion("choice");
    expect(question).toMatchObject({ id: null, kind: "choice", label: "", required: false });
    expect(question.options).toMatchObject([
      { id: null, label: "" },
      { id: null, label: "" },
    ]);
    const keys = [question.key, ...question.options.map(({ key }) => key)];
    expect(new Set(keys).size).toBe(3);
    expect(newQuestion("text").options).toEqual([]);
  });

  it("the_body_keeps_the_ids_and_the_order", () => {
    const values = questionValues([diet, meal]);
    // A text question has no options, also with options in the form.
    values[0].options = [option("a", "Beef")];
    expect(toQuestionsBody(values)).toEqual({
      questions: [diet, meal],
    });
    expect(toQuestionsBody([newQuestion("text")]).questions).toEqual([
      { id: null, kind: "text", label: "", required: false, options: [] },
    ]);
  });

  it("a_removed_question_counts_its_answers", () => {
    expect(answersLost(saved, questionValues([diet]), replies)).toBe(2);
    expect(answersLost(saved, [], replies)).toBe(3);
  });

  it("a_removed_option_counts_only_its_answers", () => {
    const [first] = questionValues(saved);
    const options = [first.options[1], option("c", "Lamb")];
    expect(answersLost(saved, withMeal({ options }), replies)).toBe(1);
  });

  it("a_new_label_counts_no_answer", () => {
    const [first] = questionValues(saved);
    const options = [{ ...first.options[0], label: "Lamb" }, first.options[1]];
    expect(answersLost(saved, withMeal({ label: "Dinner", options }), replies)).toBe(0);
  });

  it("the_same_questions_are_equal", () => {
    expect(sameQuestions(saved, structuredClone(saved))).toBe(true);
  });

  it.each<[string, EventQuestion[]]>([
    ["order", [diet, meal]],
    ["id", [{ ...meal, id: "q3" }, diet]],
    ["kind", [meal, { ...diet, kind: "choice" }]],
    ["label", [{ ...meal, label: "Dinner" }, diet]],
    ["required", [{ ...meal, required: false }, diet]],
    ["option_order", [{ ...meal, options: [meal.options[1], meal.options[0]] }, diet]],
    ["option_label", [{ ...meal, options: [meal.options[0], { id: "o2", label: "Cod" }] }, diet]],
    ["count", [meal]],
  ])("a_different_%s_is_not_equal", (_, other) => {
    expect(sameQuestions(saved, other)).toBe(false);
  });

  it("a_save_without_the_event_does_nothing", () => {
    expect(savePlan(saved, [], undefined, [], 0)).toEqual({ kind: "missing" });
  });

  it("a_save_over_the_change_of_a_different_person_does_nothing", () => {
    expect(savePlan(saved, [], [meal], replies, 0)).toEqual({ kind: "changed" });
  });

  it("a_save_asks_before_it_deletes_answers", () => {
    const after = questionValues([diet]);
    expect(savePlan(saved, after, saved, replies, 0)).toEqual({ kind: "ask", lost: 2 });
    expect(savePlan(saved, after, saved, replies, 2)).toEqual({ kind: "save" });
    // A guest replied while the dialog was open.
    const more = [...replies, reply("g3", { q1: "o1" })];
    expect(savePlan(saved, after, saved, more, 2)).toEqual({ kind: "ask", lost: 3 });
  });

  it("a_save_that_deletes_no_answer_does_not_ask", () => {
    const after = withMeal({ label: "Dinner" });
    expect(savePlan(saved, after, saved, replies, 0)).toEqual({ kind: "save" });
  });

  it("the_question_before_a_save_names_the_count", () => {
    expect(lostQuestion(1)).toBe("This deletes 1 answer. Save?");
    expect(lostQuestion(7)).toBe("This deletes 7 answers. Save?");
  });
});
