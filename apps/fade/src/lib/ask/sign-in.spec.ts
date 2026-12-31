import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Redacted } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openAccess } from "./access-store";
import { keptAtom, signOutAtom } from "./accounts";
import { signedInAtom, signInAddressAtom } from "./sign-in";

vi.mock("../database", () => import("../../testings/database"));

const id = fc.constantFrom(...OwnKey.ProviderId.literals);
const code = fc.stringMatching(/^[\w-]{10,40}$/);
const rest = fc.stringMatching(/^[0-9a-f]{64}$/);
const starts = { openrouter: "sk-or-v1-", huggingface: "hf_oauth_" };

const soon = { interval: 1 };
const closed = vi.fn();

beforeEach(() => {
  localStorage.clear();
  closed.mockClear();
  vi.stubGlobal("close", closed);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

/** A tab of Fade that shows where to sign in. */
async function tab(provider: OwnKey.ProviderId) {
  const registry = make();
  registry.mount(signInAddressAtom(provider));
  const address = () =>
    AsyncResult.getOrThrow(registry.get(signInAddressAtom(provider)));
  await vi.waitFor(address, soon);
  return { registry, search: () => new URL(address()).searchParams };
}

/** The window that the provider leads back to. */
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
      fc.asyncProperty(
        id,
        code,
        rest,
        fc.nat(2),
        async (which, given, end, at) => {
          localStorage.clear();
          const made = starts[which] + end;
          const tabs = [await tab(which), await tab(which), await tab(which)];
          for (let round = 0; round < 2; round++) {
            closed.mockClear();
            vi.stubGlobal("fetch", () =>
              Promise.resolve(Response.json({ key: made })),
            );
            const state = tabs[at]?.search().get("state") ?? "";
            const ended = await back(
              new URLSearchParams({ code: given, state }),
            );
            expect(window.location.search).toBe("");
            expect(closed).toHaveBeenCalledTimes(1);
            const { accounts, chosen } = ended.get(keptAtom);
            expect(accounts).toHaveLength(1);
            const access = await Effect.runPromise(
              openAccess(accounts[0]?.access ?? ""),
            );
            expect(Redacted.value(access.key)).toBe(made);
            expect(JSON.stringify({ ...localStorage })).not.toContain(made);
            expect(chosen?.provider).toBe(which);
            expect(localStorage).toHaveLength(1);
            ended.mount(signOutAtom);
            ended.set(signOutAtom, which);
            await vi.waitFor(
              () => expect(localStorage.getItem("fade-accounts")).toBeNull(),
              soon,
            );
            tabs[at] = await tab(which);
          }
        },
      ),
      { numRuns: 15 },
    ));

  it("closes the window when it was called off, but not to hide a failure", () =>
    fc.assert(
      fc.asyncProperty(id, code, async (which, state) => {
        const asked = vi.fn();
        vi.stubGlobal("fetch", asked);
        await tab(which);
        for (const [search, times] of [
          [{ code: state, state }, 0],
          [{ error: "invalid_client" }, 0],
          [{}, 0],
          [{ error: "access_denied" }, 1],
        ] as const) {
          closed.mockClear();
          const ended = await back(new URLSearchParams(search));
          expect(AsyncResult.isFailure(ended.get(signedInAtom))).toBe(true);
          expect(ended.get(keptAtom).accounts).toEqual([]);
          expect(closed).toHaveBeenCalledTimes(times);
        }
        expect(asked).not.toHaveBeenCalled();
      }),
      { numRuns: 15 },
    ));
});
