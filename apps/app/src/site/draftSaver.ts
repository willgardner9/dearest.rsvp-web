import type { SiteDocument } from "@dearest/blocks";
import { errorCode } from "../api/errors";
import type { SiteVersions } from "../api/generated";

export const SAVE_DELAY_MS = 1_000;

export type SaveState =
  | { kind: "saved" }
  | { kind: "unsaved" } // the timer runs
  | { kind: "saving" }
  | { kind: "error"; error: unknown }
  | { kind: "conflict" };

export type DraftSaver = {
  change(draft: SiteDocument): void;
  /** Save now. Gives true if the server has the last draft. */
  flush(): Promise<boolean>;
  /** Save, then publish. Throws the error of the publish call. Gives false if the save failed. */
  publish(): Promise<boolean>;
  state(): SaveState;
};

export function createDraftSaver(options: {
  versions: SiteVersions;
  save: (input: { draft: SiteDocument; updated_at: string }) => Promise<SiteVersions>;
  publish: (input: { updated_at: string }) => Promise<SiteVersions>;
  onState: (state: SaveState) => void;
  /** Called after each good save (with the draft) and each good publish (with null). */
  onVersions: (versions: SiteVersions, draft: SiteDocument | null) => void;
}): DraftSaver {
  let versions = options.versions;
  // The newest draft that the server does not have.
  let pending: SiteDocument | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timerSaveQueued = false;
  let saving = false;
  let failure: { error: unknown } | null = null;
  let conflict = false;
  let state: SaveState = { kind: "saved" };
  // The end of the queue. Only one request is active at a time.
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.then(job);
    // A job that fails must not stop the queue.
    queue = result.catch(() => {});
    return result;
  }

  function currentState(): SaveState {
    if (conflict) return { kind: "conflict" };
    if (saving) return { kind: "saving" };
    if (pending === null) return { kind: "saved" };
    if (timer !== null) return { kind: "unsaved" };
    if (failure) return { kind: "error", error: failure.error };
    // The save waits in the queue.
    return { kind: "saving" };
  }

  function emit() {
    const next = currentState();
    const sameError =
      next.kind !== "error" || (state.kind === "error" && state.error === next.error);
    if (next.kind === state.kind && sameError) return;
    state = next;
    options.onState(state);
  }

  function stopTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function setConflict() {
    conflict = true;
    stopTimer();
  }

  // Sends the newest draft one time. Gives true if the server accepts it.
  async function send(draft: SiteDocument): Promise<boolean> {
    stopTimer();
    saving = true;
    emit();
    let result: SiteVersions;
    try {
      result = await options.save({ draft, updated_at: versions.updated_at });
    } catch (error) {
      saving = false;
      if (errorCode(error) === "draft_conflict") setConflict();
      else failure = { error };
      emit();
      return false;
    }
    saving = false;
    failure = null;
    versions = result;
    // A change during the save gives a newer draft, which stays pending.
    if (pending === draft) {
      pending = null;
      stopTimer();
    }
    options.onVersions(versions, draft);
    emit();
    return true;
  }

  // Saves until the server has the newest draft. Stops at the first failure.
  async function sendAll(): Promise<boolean> {
    while (!conflict && pending !== null) {
      if (!(await send(pending))) return false;
    }
    return !conflict;
  }

  function saveAfterDelay() {
    timer = null;
    // One queued save is sufficient, because it takes the newest draft.
    // More queued saves would send the same draft again after a failure.
    if (timerSaveQueued) return;
    timerSaveQueued = true;
    void enqueue(async () => {
      timerSaveQueued = false;
      if (!conflict && pending !== null) await send(pending);
    });
  }

  return {
    change(draft) {
      if (conflict) return;
      pending = draft;
      stopTimer();
      timer = setTimeout(saveAfterDelay, SAVE_DELAY_MS);
      emit();
    },

    flush: () => enqueue(sendAll),

    publish: () =>
      enqueue(async () => {
        if (!(await sendAll())) return false;
        try {
          versions = await options.publish({ updated_at: versions.updated_at });
        } catch (error) {
          if (errorCode(error) !== "draft_conflict") throw error;
          setConflict();
          emit();
          return false;
        }
        options.onVersions(versions, null);
        return true;
      }),

    state: () => state,
  };
}
