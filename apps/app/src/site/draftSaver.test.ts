import type { SiteDocument } from "@dearest/blocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ApiError } from "../api/client";
import type { SiteVersions } from "../api/generated";
import { createDraftSaver, SAVE_DELAY_MS, type SaveState } from "./draftSaver";

// The saver does not read the document, so a test only needs different objects.
const doc = (name: string) => ({ schemaVersion: 1, pages: [], name }) as unknown as SiteDocument;
const draft1 = doc("1");
const draft2 = doc("2");
const draft3 = doc("3");

const versions = (updated_at: string): SiteVersions => ({ updated_at, published_at: null });
const conflict = () => new ApiError(409, { error: "draft_conflict" });

// Each call waits until the test resolves or rejects it.
function calls<Input>() {
  const inputs: Input[] = [];
  const answers: PromiseWithResolvers<SiteVersions>[] = [];
  const call = vi.fn((input: Input) => {
    const answer = Promise.withResolvers<SiteVersions>();
    inputs.push(input);
    answers.push(answer);
    return answer.promise;
  });
  return {
    call,
    inputs,
    async resolve(value: SiteVersions) {
      answers[answers.length - 1].resolve(value);
      await tick();
    },
    async reject(error: unknown) {
      answers[answers.length - 1].reject(error);
      await tick();
    },
  };
}

// Runs the promises and the timers that are due.
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

function setup() {
  const save = calls<{ draft: SiteDocument; updated_at: string }>();
  const publish = calls<{ updated_at: string }>();
  const states: SaveState[] = [];
  const onVersions = vi.fn();
  const saver = createDraftSaver({
    versions: versions("v0"),
    save: save.call,
    publish: publish.call,
    onState: (state) => states.push(state),
    onVersions,
  });
  const kinds = () => states.map((state) => state.kind);
  return { saver, save, publish, states, kinds, onVersions };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createDraftSaver", () => {
  it("saves_once_after_the_last_change", async () => {
    const { saver, save, kinds, onVersions } = setup();
    saver.change(draft1);
    await tick(400);
    saver.change(draft2);
    await tick(400);
    saver.change(draft3);
    await tick(SAVE_DELAY_MS - 1);
    expect(save.call).not.toHaveBeenCalled();
    await tick(1);
    expect(save.inputs).toEqual([{ draft: draft3, updated_at: "v0" }]);
    await save.resolve(versions("v1"));
    await tick(SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(1);
    expect(kinds()).toEqual(["unsaved", "saving", "saved"]);
    expect(onVersions.mock.calls).toEqual([[versions("v1"), draft3]]);
  });

  it("uses_the_version_of_the_last_save", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    await save.resolve(versions("v1"));
    saver.change(draft2);
    await tick(SAVE_DELAY_MS);
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v1" });
  });

  it("one_save_runs_at_a_time", async () => {
    const { saver, save, kinds } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    await tick(SAVE_DELAY_MS);
    saver.change(draft3);
    await tick(SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(1);
    await save.resolve(versions("v1"));
    expect(save.inputs[1]).toEqual({ draft: draft3, updated_at: "v1" });
    expect(kinds()).not.toContain("saved");
    await save.resolve(versions("v2"));
    expect(save.call).toHaveBeenCalledTimes(2);
    expect(saver.state()).toEqual({ kind: "saved" });
  });

  it("waits_for_the_timer_of_a_change_during_a_save", async () => {
    const { saver, save, kinds } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    await save.resolve(versions("v1"));
    expect(saver.state()).toEqual({ kind: "unsaved" });
    expect(kinds()).not.toContain("saved");
    await tick(SAVE_DELAY_MS);
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v1" });
  });

  it("is_saved_after_a_change_that_gives_the_sent_draft_again", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft1);
    await save.resolve(versions("v1"));
    expect(saver.state()).toEqual({ kind: "saved" });
    await tick(SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(1);
  });

  it("flush_saves_now", async () => {
    const { saver, save } = setup();
    await expect(saver.flush()).resolves.toBe(true);
    expect(save.call).not.toHaveBeenCalled();

    saver.change(draft1);
    const flushed = saver.flush();
    await tick();
    expect(save.inputs).toEqual([{ draft: draft1, updated_at: "v0" }]);
    await save.resolve(versions("v1"));
    await expect(flushed).resolves.toBe(true);
    await tick(SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(1);
  });

  it("flush_waits_for_the_last_draft", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    const done = vi.fn();
    void saver.flush().then(done);
    await save.resolve(versions("v1"));
    expect(done).not.toHaveBeenCalled();
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v1" });
    await save.resolve(versions("v2"));
    expect(done).toHaveBeenCalledWith(true);
  });

  it("flush_saves_a_change_that_comes_during_the_flush", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    const done = vi.fn();
    void saver.flush().then(done);
    await tick();
    saver.change(draft2);
    await save.resolve(versions("v1"));
    expect(done).not.toHaveBeenCalled();
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v1" });
    await save.resolve(versions("v2"));
    expect(done).toHaveBeenCalledWith(true);
  });

  it("error_keeps_the_draft", async () => {
    const { saver, save } = setup();
    const error = new Error("network");
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    await save.reject(error);
    expect(saver.state()).toEqual({ kind: "error", error });
    await tick(10 * SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(1);

    const flushed = saver.flush();
    await tick();
    expect(save.inputs[1]).toEqual({ draft: draft1, updated_at: "v0" });
    await save.reject(error);
    await expect(flushed).resolves.toBe(false);
    expect(save.call).toHaveBeenCalledTimes(2);

    saver.change(draft2);
    expect(saver.state()).toEqual({ kind: "unsaved" });
    await tick(SAVE_DELAY_MS);
    expect(save.inputs[2]).toEqual({ draft: draft2, updated_at: "v0" });
  });

  it("is_unsaved_after_a_failed_save_with_a_newer_change", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    await save.reject(new Error("network"));
    expect(saver.state()).toEqual({ kind: "unsaved" });
    await tick(SAVE_DELAY_MS);
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v0" });
  });

  it("retries_one_time_after_many_changes_during_a_failed_save", async () => {
    const { saver, save } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    await tick(SAVE_DELAY_MS);
    saver.change(draft3);
    await tick(SAVE_DELAY_MS);
    await save.reject(new Error("network"));
    expect(save.inputs[1]).toEqual({ draft: draft3, updated_at: "v0" });
    await save.reject(new Error("network"));
    await tick(10 * SAVE_DELAY_MS);
    expect(save.call).toHaveBeenCalledTimes(2);
    expect(saver.state().kind).toBe("error");
  });

  it("conflict_stops_all_saves", async () => {
    const { saver, save, publish, kinds } = setup();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    saver.change(draft2);
    const waiting = saver.flush();
    await save.reject(conflict());
    await expect(waiting).resolves.toBe(false);
    expect(saver.state()).toEqual({ kind: "conflict" });

    saver.change(draft3);
    await tick(SAVE_DELAY_MS);
    await expect(saver.flush()).resolves.toBe(false);
    await expect(saver.publish()).resolves.toBe(false);
    expect(save.call).toHaveBeenCalledTimes(1);
    expect(publish.call).not.toHaveBeenCalled();
    expect(kinds()).toEqual(["unsaved", "saving", "conflict"]);
  });

  it("publish_saves_first", async () => {
    const { saver, save, publish, onVersions } = setup();
    saver.change(draft1);
    const published = saver.publish();
    await tick();
    expect(publish.call).not.toHaveBeenCalled();
    await save.resolve(versions("v1"));
    expect(publish.inputs).toEqual([{ updated_at: "v1" }]);
    const result = { updated_at: "v1", published_at: "p1" };
    await publish.resolve(result);
    await expect(published).resolves.toBe(true);
    expect(onVersions.mock.calls).toEqual([
      [versions("v1"), draft1],
      [result, null],
    ]);
  });

  it("publish_does_not_run_after_a_bad_save", async () => {
    const { saver, save, publish } = setup();
    saver.change(draft1);
    const published = saver.publish();
    await tick();
    await save.reject(new Error("network"));
    await expect(published).resolves.toBe(false);
    expect(publish.call).not.toHaveBeenCalled();
  });

  it("publish_conflict", async () => {
    const first = setup();
    const refused = first.saver.publish();
    await tick();
    await first.publish.reject(conflict());
    await expect(refused).resolves.toBe(false);
    expect(first.saver.state()).toEqual({ kind: "conflict" });

    const second = setup();
    const error = new ApiError(500, { error: "internal" });
    const failed = expect(second.saver.publish()).rejects.toBe(error);
    await tick();
    await second.publish.reject(error);
    await failed;
    expect(second.saver.state()).toEqual({ kind: "saved" });
    expect(second.states).toEqual([]);
  });

  it("change_during_publish_saves_later", async () => {
    const { saver, save, publish } = setup();
    const published = saver.publish();
    await tick();
    saver.change(draft1);
    await tick(SAVE_DELAY_MS);
    expect(save.call).not.toHaveBeenCalled();
    await publish.resolve({ updated_at: "v1", published_at: "p1" });
    await expect(published).resolves.toBe(true);
    expect(save.inputs).toEqual([{ draft: draft1, updated_at: "v1" }]);
    await save.resolve(versions("v2"));
    expect(saver.state()).toEqual({ kind: "saved" });
  });

  it("runs_one_request_at_a_time_for_publish_and_flush", async () => {
    const { saver, save, publish } = setup();
    saver.change(draft1);
    const first = saver.publish();
    const second = saver.publish();
    await tick();
    expect(save.call).toHaveBeenCalledTimes(1);
    expect(publish.call).not.toHaveBeenCalled();
    await save.resolve(versions("v1"));
    expect(publish.call).toHaveBeenCalledTimes(1);

    saver.change(draft2);
    const flushed = saver.flush();
    await tick(SAVE_DELAY_MS);
    expect(publish.call).toHaveBeenCalledTimes(1);
    expect(save.call).toHaveBeenCalledTimes(1);
    await publish.resolve({ updated_at: "v2", published_at: "p2" });
    await expect(first).resolves.toBe(true);

    // The second publish saves the newest draft before it publishes.
    expect(save.inputs[1]).toEqual({ draft: draft2, updated_at: "v2" });
    expect(publish.call).toHaveBeenCalledTimes(1);
    await save.resolve(versions("v3"));
    expect(publish.inputs[1]).toEqual({ updated_at: "v3" });
    await publish.resolve({ updated_at: "v4", published_at: "p4" });
    await expect(second).resolves.toBe(true);
    await expect(flushed).resolves.toBe(true);
    expect(save.call).toHaveBeenCalledTimes(2);
  });
});
