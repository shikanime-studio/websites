import type { PhotoEdits, Stamp } from "./edits";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave } from "./autosave";
import {
  addLayer,
  commit,
  createEdits,
  currentFork,
  forkFrom,
  GlobalLayerId,
  history,
  patchLayer,
  photoEditsSchema,
  removeLayer,
  restore,
  setParam,
  switchFork,
  visibleOverlays,
} from "./edits";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

const labels = (edits: PhotoEdits) => history(edits).map((v) => v.label);

const exposure = (edits: PhotoEdits) => {
  const { light } = edits.draft[0]!.modules;
  const { exposure: value = 0 } = light ?? {};
  return value;
};

function edited(stamp: Stamp) {
  let edits = createEdits(stamp);
  for (const value of [1, 2]) {
    const draft = setParam(edits, GlobalLayerId, "light", "exposure", value);
    edits = commit(draft, stamp);
  }
  return edits;
}

describe("versions", () => {
  it("records a version per commit and none when nothing changed", () => {
    const stamp = stamps();
    const edits = edited(stamp);
    expect(labels(edits)).toEqual([
      "Exposure 2.00",
      "Exposure 1.00",
      "Original",
    ]);
    expect(commit(edits, stamp)).toBe(edits);
  });

  it("returns to an older version without losing the ones after it", () => {
    const stamp = stamps();
    const edits = edited(stamp);
    const [, second, original] = history(edits);
    const back = restore(edits, original!.id, stamp);
    expect(exposure(back)).toBe(0);
    expect(labels(back)[0]).toBe('Restore "Original"');
    expect(labels(back)).toHaveLength(4);
    expect(exposure(restore(back, second!.id, stamp))).toBe(1);
    // Labels do not nest when a restored version is itself restored.
    const later = restore(back, second!.id, stamp);
    expect(labels(restore(later, history(back)[0]!.id, stamp))[0]).toBe(
      'Restore "Original"',
    );
  });

  it("keeps an unsaved draft when time travelling", () => {
    const stamp = stamps();
    const edits = edited(stamp);
    const draft = setParam(edits, GlobalLayerId, "light", "exposure", 3);
    const back = restore(draft, history(edits)[2]!.id, stamp);
    expect(labels(back).slice(0, 2)).toEqual([
      'Restore "Original"',
      "Exposure 3.00",
    ]);
  });
});

it("forgets a slider that went back to its default", () => {
  const stamp = stamps();
  const edits = createEdits(stamp);
  const moved = setParam(edits, GlobalLayerId, "light", "exposure", 1);
  const back = setParam(moved, GlobalLayerId, "light", "exposure", 0);
  expect(back.draft).toEqual(edits.draft);
  expect(commit(back, stamp)).toBe(back);
});

describe("forks", () => {
  it("edit independently from a shared version", () => {
    const stamp = stamps();
    const main = edited(stamp);
    const mainId = currentFork(main).id;
    let fork = forkFrom(main, history(main)[1]!.id, stamp);
    expect(exposure(fork)).toBe(1);
    fork = commit(
      setParam(fork, GlobalLayerId, "light", "contrast", 0.5),
      stamp,
    );
    expect(labels(fork)).toEqual([
      "Contrast 0.50",
      "Exposure 1.00",
      "Original",
    ]);
    const back = switchFork(fork, mainId, stamp);
    expect(labels(back)).toEqual(labels(main));
    expect(back.draft).toEqual(main.draft);
  });
});

describe("overlays", () => {
  it("stack over the global one, which cannot be removed or masked", () => {
    const stamp = stamps();
    let edits = addLayer(createEdits(stamp), "linear", stamp);
    edits = addLayer(edits, "linear", stamp);
    expect(edits.draft.map(({ name }) => name)).toEqual([
      "Global",
      "Linear 1",
      "Linear 2",
    ]);
    expect(removeLayer(edits, GlobalLayerId)).toBe(edits);
    const mask = edits.draft[1]!.mask;
    expect(
      patchLayer(edits, GlobalLayerId, { mask, opacity: 0.5 }).draft[0],
    ).toMatchObject({ mask: { kind: "all" }, opacity: 0.5 });
  });

  it("draws only the visible ones", () => {
    const stamp = stamps();
    const edits = addLayer(createEdits(stamp), "radial", stamp);
    const hidden = patchLayer(edits, GlobalLayerId, { visible: false });
    expect(visibleOverlays(hidden.draft)).toEqual([
      {
        modules: {},
        mask: edits.draft[1]!.mask,
        opacity: 1,
      },
    ]);
  });
});

describe("stored edits", () => {
  it("are read back as they were, and refused when inconsistent", () => {
    const edits = edited(stamps());
    const stored: unknown = JSON.parse(JSON.stringify(edits));
    expect(photoEditsSchema.parse(stored)).toEqual(edits);
    expect(
      photoEditsSchema.safeParse({ ...edits, fork: "gone" }).success,
    ).toBe(false);
  });
});

describe("autosave", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("saves once changes pause, and at once on a flush or another key", () => {
    const save = vi.fn();
    const autosave = createAutosave<number>(save, 500);
    autosave.schedule("a", 1);
    vi.advanceTimersByTime(400);
    autosave.schedule("a", 2);
    vi.advanceTimersByTime(400);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(save.mock.calls).toEqual([["a", 2]]);

    autosave.schedule("a", 3);
    autosave.schedule("b", 4);
    expect(save).toHaveBeenLastCalledWith("a", 3);
    autosave.flush();
    expect(save).toHaveBeenLastCalledWith("b", 4);
    autosave.flush();
    vi.runAllTimers();
    expect(save).toHaveBeenCalledTimes(3);
  });
});
