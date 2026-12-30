// @vitest-environment node
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Option, Redacted } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answererAtom } from "./ask-model";
import {
  addKeyAtom,
  changeKeyAtom,
  keptAtom,
  readKept,
  removeKeyAtom,
} from "./own-key";

const starts = {
  anthropic: "sk-ant-api03-",
  google: "",
  openrouter: "sk-or-v1-",
};

const typed = fc.constantFrom(...OwnKey.ProviderId.literals).chain((provider) =>
  fc.record({
    provider: fc.constant(provider),
    model: fc.constantFrom(
      ...OwnKey.providers[provider].models.map(({ id }) => id),
    ),
    key: fc
      .stringMatching(/^[\w-]{30,60}$/)
      .map((text) => starts[provider] + text),
  }),
);

const stored = new Map<string, string>();

beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, text: string) => stored.set(name, text),
    removeItem: (name: string) => stored.delete(name),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Adds a key, with a provider that answers with this status. */
async function adding(key: typeof OwnKey.OwnKey.Encoded, status: number) {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("{}", { status })));
  const registry = make();
  registry.mount(addKeyAtom);
  registry.set(addKeyAtom, key);
  await vi.waitFor(() => expect(registry.get(addKeyAtom).waiting).toBe(false));
  return registry;
}

describe("the key of the person", () => {
  it("is kept once its provider takes it, and then until it is removed", () =>
    fc.assert(
      fc.asyncProperty(typed, fc.boolean(), async (key, isFirst) => {
        stored.clear();
        const registry = await adding(key, 200);
        registry.set(changeKeyAtom, { isFirst });
        const kept = Option.getOrNull(await Effect.runPromise(readKept));
        expect(kept?.isFirst).toBe(isFirst);
        expect(kept?.own.model).toBe(key.model);
        expect(kept && Redacted.value(kept.own.key)).toBe(key.key);
        registry.set(removeKeyAtom, undefined);
        expect(registry.get(keptAtom)).toBeNull();
        expect([...stored]).toEqual([]);
      }),
      { numRuns: 30 },
    ));

  it("is not kept when its provider refuses it, or it can't be one", () =>
    fc.assert(
      fc.asyncProperty(
        typed,
        fc.constantFrom(400, 401, 402, 403, 404, 429, 500),
        fc.boolean(),
        async (key, status, isCut) => {
          const registry = await adding(
            isCut ? { ...key, key: key.key.slice(0, 5) } : key,
            isCut ? 200 : status,
          );
          expect(AsyncResult.isFailure(registry.get(addKeyAtom))).toBe(true);
          expect([...stored]).toEqual([]);
        },
      ),
      { numRuns: 30 },
    ));

  it("answers only where the browser has no model, unless told to", () =>
    fc.assert(
      fc.asyncProperty(
        typed,
        fc.constantFrom("available", "downloadable", "unavailable"),
        fc.boolean(),
        async (key, state, isFirst) => {
          vi.stubGlobal("LanguageModel", {
            availability: () => Promise.resolve(state),
          });
          const registry = await adding(key, 200);
          registry.set(changeKeyAtom, { isFirst });
          registry.mount(answererAtom("en"));
          await vi.waitFor(() =>
            expect(registry.get(answererAtom("en"))._tag).not.toBe("Waiting"),
          );
          expect(registry.get(answererAtom("en"))._tag).toBe(
            isFirst || state !== "available" ? "OwnKey" : "BuiltIn",
          );
          registry.set(removeKeyAtom, undefined);
          await vi.waitFor(() =>
            expect(registry.get(answererAtom("en"))).toEqual(
              state === "available"
                ? { _tag: "BuiltIn" }
                : { _tag: "None", canGet: state === "downloadable" },
            ),
          );
        },
      ),
      { numRuns: 30 },
    ));
});
