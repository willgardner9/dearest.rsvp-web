import { arrayMove, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ActionIcon,
  Button,
  Checkbox,
  Fieldset,
  Group,
  Menu,
  Modal,
  Paper,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { DotsSixVerticalIcon, PlusIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useContext, useEffect, useRef, useState } from "react";
import {
  errorMessage,
  eventKeys,
  loadEventNow,
  useSaveQuestions,
  type EventQuestion,
  type WeddingEvent,
} from "../api";
import { AppAlert } from "../components/AppAlert";
import { SortableList } from "../site/SortableList";
import { DrawerEscapeContext } from "./drawerEscape";
import classes from "./InviteDrawer.module.css";
import {
  LABEL_MAX,
  lostQuestion,
  newOption,
  newQuestion,
  OPTION_MAX,
  OPTIONS_MAX,
  questionErrors,
  QUESTIONS_MAX,
  questionValues,
  savePlan,
  TOO_FEW_OPTIONS,
  toQuestionsBody,
  type QuestionValues,
} from "./questionForm";

// A change that is not saved, and the questions that it started from.
type Draft = { base: EventQuestion[]; values: QuestionValues[] };

type Problem =
  | { kind: "missing" }
  | { kind: "changed" }
  | { kind: "load" | "save"; error: unknown };

const bodyText = (values: QuestionValues[]) => JSON.stringify(toQuestionsBody(values));

type Props = { tenantId: string; event: WeddingEvent };

/** The questions of an event, in the event drawer. */
export function QuestionsTab({ tenantId, event }: Props) {
  const queryClient = useQueryClient();
  const saver = useSaveQuestions(tenantId, event.id);
  // `null` with no change. The form then shows each new load of the event.
  const [draft, setDraft] = useState<Draft | null>(null);
  const values = draft?.values ?? questionValues(event.questions);
  const [tried, setTried] = useState(false);
  const errors = tried ? questionErrors(values) : {};
  const [busy, setBusy] = useState(false);
  // A second click can come before the page shows `busy`.
  const running = useRef(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The number of answers in the open dialog.
  const [asking, setAsking] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [dragging, setDragging] = useState(false);
  // The option that gets the focus when it shows.
  const [newKey, setNewKey] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);

  // `Escape` must close the dialog or stop the drag, and not close the drawer.
  const lockEscape = useContext(DrawerEscapeContext);
  const locked = dragging || asking !== null;
  useEffect(() => {
    if (!locked) return;
    lockEscape(true);
    return () => lockEscape(false);
  }, [locked, lockEscape]);

  function change(next: (values: QuestionValues[]) => QuestionValues[]) {
    setSaved(false);
    const base = draft?.base ?? event.questions;
    const changed = next(values);
    if (bodyText(changed) === bodyText(questionValues(base))) {
      setDraft(null);
      // An old error is not correct for the next change.
      setProblem(null);
    } else {
      setDraft({ base, values: changed });
    }
  }

  const changeQuestion = (key: string, changes: Partial<QuestionValues>) =>
    change((values) =>
      values.map((question) => (question.key === key ? { ...question, ...changes } : question)),
    );

  const move = (key: string, overKey: string) =>
    change((values) => {
      const index = (wanted: string) => values.findIndex((question) => question.key === wanted);
      return arrayMove(values, index(key), index(overKey));
    });

  const remove = (key: string) => {
    change((values) => values.filter((question) => question.key !== key));
    // The remove button goes away, so the focus needs a new place.
    requestAnimationFrame(() => addButton.current?.focus());
  };

  async function save(accepted: number) {
    if (!draft || running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    let step: "load" | "save" = "load";
    try {
      const now = await loadEventNow(tenantId, event.id);
      const { base, values } = draft;
      const plan = savePlan(base, values, now.event?.questions, now.replies, accepted);
      if (plan.kind === "ask") {
        setAsking(plan.lost);
        return;
      }
      setAsking(null);
      if (plan.kind === "missing") {
        setProblem(plan);
      } else if (plan.kind === "changed") {
        // The page then has the new questions, for the button that drops the changes.
        queryClient.setQueryData(eventKeys.list(tenantId), now.events);
        setProblem(plan);
      } else {
        step = "save";
        // The tab can be hidden before the end, so use the promise.
        await saver.mutateAsync(toQuestionsBody(values));
        setDraft(null);
        setTried(false);
        setSaved(true);
      }
    } catch (error) {
      setAsking(null);
      setProblem({ kind: step, error });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function submit() {
    if (Object.keys(questionErrors(values)).length > 0) {
      setTried(true);
      return;
    }
    void save(0);
  }

  function drop() {
    setDraft(null);
    setProblem(null);
    setTried(false);
    // The button goes away, so the focus needs a new place.
    requestAnimationFrame(() => addButton.current?.focus());
  }

  return (
    <form
      className={classes.panel}
      noValidate
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        submit();
      }}
    >
      <Stack flex={1}>
        {/* A save replaces the list, so text that the couple types now would get lost. */}
        <Fieldset variant="unstyled" disabled={busy} miw={0}>
          <Stack>
            {values.length === 0 && (
              <Text c="dimmed">
                This event has no questions. Guests who come can answer the questions that you add.
              </Text>
            )}
            <SortableList
              ids={values.map((question) => question.key)}
              labelOf={(key) => `question ${values.findIndex((q) => q.key === key) + 1}`}
              onMove={move}
              onDragging={setDragging}
            >
              {values.map((question, index) => (
                <Question
                  key={question.key}
                  question={question}
                  number={index + 1}
                  errors={errors}
                  disabled={busy}
                  newKey={newKey}
                  onChange={(changes) => changeQuestion(question.key, changes)}
                  onAddOption={() => {
                    const option = newOption();
                    setNewKey(option.key);
                    changeQuestion(question.key, { options: [...question.options, option] });
                  }}
                  onRemove={() => remove(question.key)}
                />
              ))}
            </SortableList>
            <Menu position="bottom-start">
              <Menu.Target>
                <Button
                  ref={addButton}
                  variant="default"
                  leftSection={<PlusIcon size={16} aria-hidden="true" />}
                  style={{ alignSelf: "flex-start" }}
                  disabled={values.length >= QUESTIONS_MAX}
                >
                  Add question
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item onClick={() => change((v) => [...v, newQuestion("text")])}>
                  Text
                </Menu.Item>
                <Menu.Item onClick={() => change((v) => [...v, newQuestion("choice")])}>
                  Pick one
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Stack>
        </Fieldset>
        <Stack className={classes.bar} gap="xs">
          {problem?.kind === "missing" && (
            <AppAlert kind="error" title="Could not save the questions">
              A different person deleted this event. Your changes are not saved.
            </AppAlert>
          )}
          {problem?.kind === "changed" && draft && (
            <AppAlert kind="error" title="Could not save the questions">
              <Stack gap="xs" align="flex-start">
                <Text size="sm">
                  A different person changed the questions. To see the new questions, drop your
                  changes.
                </Text>
                <Button variant="default" size="xs" onClick={drop}>
                  Drop my changes
                </Button>
              </Stack>
            </AppAlert>
          )}
          {(problem?.kind === "load" || problem?.kind === "save") && (
            <AppAlert
              kind="error"
              title={
                problem.kind === "load"
                  ? "Could not check the questions"
                  : "Could not save the questions"
              }
            >
              {errorMessage(problem.error)}
            </AppAlert>
          )}
          <Group justify="flex-end">
            {saved && !draft && (
              <Text size="sm" c="dimmed" role="status">
                Saved
              </Text>
            )}
            <Button ref={saveButton} type="submit" disabled={!draft} loading={busy}>
              Save
            </Button>
          </Group>
        </Stack>
      </Stack>
      {/* The drawer has a z-index of 200, so the dialog needs a larger one. */}
      <Modal
        opened={asking !== null}
        onClose={() => {
          // The save goes on, so the dialog stays until its end.
          if (!busy) setAsking(null);
        }}
        title="Save questions"
        zIndex={300}
        // `Save` was disabled when the dialog opened, so Mantine cannot find it again.
        returnFocus={false}
        onExitTransitionEnd={() => saveButton.current?.focus()}
      >
        <Stack>
          <Text>{lostQuestion(asking ?? 0)}</Text>
          <Group justify="flex-end">
            <Button variant="default" disabled={busy} onClick={() => setAsking(null)}>
              Cancel
            </Button>
            <Button color="red" loading={busy} onClick={() => void save(asking ?? 0)}>
              Save
            </Button>
          </Group>
        </Stack>
      </Modal>
    </form>
  );
}

type QuestionProps = {
  question: QuestionValues;
  number: number;
  errors: Record<string, string>;
  disabled: boolean;
  newKey: string | null;
  onChange: (changes: Partial<QuestionValues>) => void;
  onAddOption: () => void;
  onRemove: () => void;
};

function Question(props: QuestionProps) {
  const { question, number, errors, disabled, newKey, onChange, onAddOption, onRemove } = props;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id: question.key, disabled });
  const addOption = useRef<HTMLButtonElement>(null);
  const error = errors[question.key];
  const tooFew = error === TOO_FEW_OPTIONS;
  const name = `question ${number}`;

  const changeOption = (key: string, label: string) =>
    onChange({
      options: question.options.map((option) =>
        option.key === key ? { ...option, label } : option,
      ),
    });

  const removeOption = (key: string) => {
    onChange({ options: question.options.filter((option) => option.key !== key) });
    // The remove button goes away, so the focus needs a new place.
    requestAnimationFrame(() => addOption.current?.focus());
  };

  return (
    <Paper
      ref={setNodeRef}
      withBorder
      p="sm"
      role="group"
      aria-label={`Question ${number}`}
      // `Translate` does not change the size of a question with a different height.
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap">
          <ActionIcon
            ref={setActivatorNodeRef}
            variant="subtle"
            color="gray"
            disabled={disabled}
            aria-label={`Move ${name}`}
            style={{ cursor: "grab", touchAction: "none" }}
            {...attributes}
            {...listeners}
          >
            <DotsSixVerticalIcon size={20} aria-hidden="true" />
          </ActionIcon>
          <Text size="sm" c="dimmed" flex={1}>
            {question.kind === "text" ? "Text" : "Pick one"}
          </Text>
          <ActionIcon variant="subtle" color="red" aria-label={`Remove ${name}`} onClick={onRemove}>
            <TrashIcon size={18} aria-hidden="true" />
          </ActionIcon>
        </Group>
        <TextInput
          label={`Question ${number}`}
          maxLength={LABEL_MAX}
          value={question.label}
          error={tooFew ? null : error}
          onChange={(input) => onChange({ label: input.currentTarget.value })}
        />
        <Checkbox
          label="Required"
          checked={question.required}
          onChange={(input) => onChange({ required: input.currentTarget.checked })}
        />
        {question.kind === "choice" && (
          <>
            {question.options.map((option, index) => (
              <Group key={option.key} gap="xs" wrap="nowrap" align="flex-start">
                <TextInput
                  flex={1}
                  miw={0}
                  aria-label={`Option ${index + 1} of ${name}`}
                  placeholder={`Option ${index + 1}`}
                  maxLength={OPTION_MAX}
                  autoFocus={option.key === newKey}
                  value={option.label}
                  error={errors[option.key]}
                  onChange={(input) => changeOption(option.key, input.currentTarget.value)}
                />
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="lg"
                  aria-label={`Remove option ${index + 1} of ${name}`}
                  onClick={() => removeOption(option.key)}
                >
                  <XIcon size={18} aria-hidden="true" />
                </ActionIcon>
              </Group>
            ))}
            {tooFew && (
              <Text size="xs" c="red" role="alert">
                {error}
              </Text>
            )}
            <Button
              ref={addOption}
              variant="subtle"
              size="xs"
              leftSection={<PlusIcon size={14} aria-hidden="true" />}
              style={{ alignSelf: "flex-start" }}
              aria-label={`Add option to ${name}`}
              disabled={question.options.length >= OPTIONS_MAX}
              onClick={onAddOption}
            >
              Add option
            </Button>
          </>
        )}
      </Stack>
    </Paper>
  );
}
