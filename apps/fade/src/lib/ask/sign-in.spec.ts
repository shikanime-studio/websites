import { Redacted } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keptAtom, removeKeyAtom } from "./own-key";
import { signedInAtom, signInAddressAtom } from "./sign-in";

const code = fc.stringMatching(/^[\w-]{10,40}$/);
const key = fc.stringMatching(/^sk-or-v1-[0-9a-f]{64}$/);

const soon = { interval: 1 };

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

/** A tab of Fade that shows where to sign in. */
async function tab() {
  const registry = make();
  registry.mount(signInAddressAtom);
  const address = () => AsyncResult.getOrThrow(registry.get(signInAddressAtom));
  await vi.waitFor(address, soon);
  return { registry, search: () => new URL(address()).searchParams };
}

/** The tab that the provider leads back to. */
async function back(search: URLSearchParams) {
  window.history.replaceState(null, "", `/signed-in?${search}`);
  const registry = make();
  registry.mount(signedInAtom);
  await vi.waitFor(
    () =>
      expect(AsyncResult.isNotInitial(registry.get(signedInAtom))).toBe(true),
    soon,
  );
  return registry;
}

describe("signing in for a model", () => {
  it("works from any of the open tabs, again after signing out", () =>
    fc.assert(
      fc.asyncProperty(code, key, fc.nat(2), async (given, made, at) => {
        localStorage.clear();
        const tabs = [await tab(), await tab(), await tab()];
        for (let round = 0; round < 2; round++) {
          vi.stubGlobal("fetch", () =>
            Promise.resolve(Response.json({ key: made })),
          );
          const state = tabs[at]?.search().get("state") ?? "";
          const ended = await back(new URLSearchParams({ code: given, state }));
          expect(window.location.search).toBe("");
          const kept = ended.get(keptAtom);
          expect(kept && Redacted.value(kept.own.key)).toBe(made);
          expect(localStorage).toHaveLength(1);
          ended.set(removeKeyAtom, undefined);
          expect(localStorage.getItem("fade-own-key")).toBeNull();
          tabs[at] = await tab();
        }
      }),
      { numRuns: 15 },
    ));

  it("keeps nothing when the link back is not of this browser", () =>
    fc.assert(
      fc.asyncProperty(code, code, async (given, state) => {
        const asked = vi.fn();
        vi.stubGlobal("fetch", asked);
        await tab();
        const ended = await back(new URLSearchParams({ code: given, state }));
        expect(AsyncResult.isFailure(ended.get(signedInAtom))).toBe(true);
        expect(ended.get(keptAtom)).toBeNull();
        expect(asked).not.toHaveBeenCalled();
      }),
      { numRuns: 15 },
    ));
});
