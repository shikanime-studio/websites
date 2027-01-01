import type { PhotoEdits } from "./edits";
import { Effect, Layer, Option, Result, Stream } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { editsSavedAtom } from "../ui-atoms";
import { changeEdits } from "./change-edits";
import {
  createEdits,
  currentFork,
  forkFrom,
  history,
  replaceDraft,
  systemStamp,
} from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";

const file = new File(["a"], "a.jpg", { lastModified: 1 });
const key = photoKey(file);

/** Each adds something that was not there, so doing it twice would show. */
const changes = {
  edit: (edits: PhotoEdits) => {
    const [global, ...others] = edits.draft;
    const next = { ...global!, opacity: global!.opacity / 2 };
    return replaceDraft(edits, [next, ...others], "Fade", systemStamp);
  },
  fork: (edits: PhotoEdits) =>
    forkFrom(edits, currentFork(edits).head, systemStamp),
};

type Moment = "loading" | "saving";

/** Storage that says when it is used, to do something else meanwhile. */
const setUp = (
  state: { stored?: PhotoEdits },
  meanwhile: (moment: Moment) => void = () => {},
) => {
  return Layer.succeed(EditsStore, {
    savedElsewhere: Stream.empty,
    greet: () => Effect.void,
    keys: Effect.succeed(new Set<string>()),
    remove: () => Effect.void,
    load: () =>
      Effect.sync(() => {
        const loaded = Option.fromUndefinedOr(state.stored);
        meanwhile("loading");
        return loaded;
      }).pipe(Effect.tap(Effect.yieldNow)),
    save: (_, edits) =>
      Effect.sync(() => {
        meanwhile("saving");
        state.stored = edits;
      }),
  });
};

describe("changeEdits", () => {
  it("changes a photo once, wherever it is by then", async () => {
    const opens = fc.constantFrom("before", "loading", "saving", "never");
    const kind = fc.constantFrom("edit" as const, "fork" as const);
    await fc.assert(
      fc.asyncProperty(opens, kind, async (when, name) => {
        const registry = AtomRegistry.make();
        const before = createEdits(systemStamp);
        const state = { stored: before };
        const open = (moment: string) => {
          if (moment !== when) return;
          const edits = state.stored;
          registry.set(activeEditsAtom, { key, edits, saved: edits });
        };
        open("before");
        const answered = await changeEdits(
          key,
          (edits) => Result.succeed(changes[name](edits)),
          registry,
        ).pipe(Effect.provide(setUp(state, open)), Effect.runPromise);
        const active = registry.get(activeEditsAtom)?.edits;
        const edits = when === "never" ? state.stored : active!;
        expect(edits).toEqual(answered);
        // On screen, the session is the one that saves it, and says so.
        const isStoredHere = when === "saving" || when === "never";
        expect(registry.get(editsSavedAtom)).toBe(isStoredHere ? 1 : 0);
        expect(history(edits)).toHaveLength(name === "edit" ? 2 : 1);
        expect(edits.forks).toHaveLength(name === "fork" ? 2 : 1);
      }),
    );
  });

  it("loses none of the changes made at once", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 6 }), async (count) => {
        const state: { stored?: PhotoEdits } = {};
        const change = changeEdits(
          key,
          (edits) => Result.succeed(changes.edit(edits)),
          AtomRegistry.make(),
        );
        await Effect.forEach(
          Array.from({ length: count }).keys(),
          () => change,
          {
            concurrency: "unbounded",
          },
        ).pipe(Effect.provide(setUp(state)), Effect.runPromise);
        expect(history(state.stored!)).toHaveLength(count + 1);
      }),
    );
  });

  it("saves nothing when it is refused, or changes nothing", async () => {
    const state: { stored?: PhotoEdits } = {};
    const store = setUp(state);
    const registry = AtomRegistry.make();
    const attempt = (change: () => Result.Result<PhotoEdits, string>) =>
      changeEdits(key, change, registry).pipe(
        Effect.exit,
        Effect.provide(store),
        Effect.runPromise,
      );
    const refused = await attempt(() => Result.fail("no"));
    expect(refused._tag).toBe("Failure");
    await changeEdits(key, (edits) => Result.succeed(edits), registry).pipe(
      Effect.provide(store),
      Effect.runPromise,
    );
    expect(state.stored).toBeUndefined();
    expect(registry.get(editsSavedAtom)).toBe(0);
  });
});
