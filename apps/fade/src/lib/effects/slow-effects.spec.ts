import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { offAtFirst, pluginsOffAtom } from "../plugins/off-atoms";
import {
  noteDrawing,
  slowEffectsAtom,
  takeNote,
  watchEffects,
} from "./slow-effects";

const clear = () => {
  localStorage.clear();
  sessionStorage.clear();
};
beforeEach(clear);

const ids = fc.uniqueArray(fc.stringMatching(/^[a-z]{1,2}$/), { minLength: 1 });

describe("slowEffectsAtom", () => {
  it("switches off what is slow, and on again what no longer is", async () => {
    const changes = fc.array(fc.record({ ids, isSlow: fc.boolean() }));
    await fc.assert(
      fc.property(changes, (all) => {
        clear();
        const registry = makeRegistry();
        const slow = new Set<string>();
        for (const change of all) {
          registry.set(slowEffectsAtom, change);
          for (const id of change.ids) {
            if (change.isSlow) slow.add(id);
            else slow.delete(id);
          }
          const expected = [...slow].sort();
          expect([...registry.get(slowEffectsAtom)].sort()).toEqual(expected);
          expect([...registry.get(pluginsOffAtom)].sort()).toEqual(
            [...slow, ...offAtFirst].sort(),
          );
        }
        registry.dispose();
      }),
    );
  });
});

/** Two loads of the page, one after the other. */
const loads = fc.uniqueArray(fc.nat(), { minLength: 2, maxLength: 2 });

describe("a note of what is being drawn", () => {
  it("is there for the next load of the page, once", async () => {
    await fc.assert(
      fc.property(fc.array(fc.string()), loads, (drawn, [last, next]) => {
        noteDrawing(drawn, last);
        expect(takeNote(next)).toEqual(drawn);
        expect(takeNote(next)).toEqual([]);
      }),
    );
  });

  it("switches off what a tab did not survive, and nothing after a goodbye", async () => {
    await fc.assert(
      fc.property(ids, loads, fc.boolean(), (drawn, [before, now], isLeft) => {
        clear();
        const last = makeRegistry();
        const stop = watchEffects(last, before);
        noteDrawing(drawn, before);
        if (isLeft) window.dispatchEvent(new Event("pagehide"));
        stop();
        last.dispose();

        const next = makeRegistry();
        watchEffects(next, now)();
        expect(next.get(slowEffectsAtom)).toEqual(isLeft ? [] : drawn);
        next.dispose();
      }),
    );
  });

  it("switches nothing off when Photos is opened again while it draws", async () => {
    await fc.assert(
      fc.property(ids, loads, (drawn, [now, next]) => {
        clear();
        const registry = makeRegistry();
        watchEffects(registry, now)();
        noteDrawing(drawn, now);
        watchEffects(registry, now)();
        expect(registry.get(slowEffectsAtom)).toEqual([]);
        // It may still be what the tab does not survive.
        expect(takeNote(next)).toEqual(drawn);
        registry.dispose();
      }),
    );
  });
});
