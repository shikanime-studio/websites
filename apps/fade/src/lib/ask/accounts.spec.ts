// @vitest-environment node
import type { Choice } from "./accounts";
import { Messages } from "@shikanime-studio/companion";
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { fn } from "effect/reactivity/Atom";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openAccess } from "./access-store";
import {
  chooseModelAtom,
  keepAccount,
  keptAtom,
  letLookAtom,
  readKept,
  signOutAtom,
  useCompanionAtom,
} from "./accounts";
import { answererAtom } from "./ask-model";
import { eraseOldKeys, oldKeysPlace } from "./old-keys";

vi.mock("../database", () => import("../../testings/database"));

const starts = {
  openrouter: "sk-or-v1-",
  huggingface: "hf_oauth_",
};

const id = fc.constantFrom(...OwnKey.ProviderId.literals);
const givenBy = (provider: OwnKey.ProviderId) =>
  fc.record({
    provider: fc.constant(provider),
    key: fc
      .stringMatching(/^[\w-]{30,60}$/)
      .map((text) => starts[provider] + text),
  });
/** One for each of some providers. */
const several = fc
  .uniqueArray(id, { minLength: 1 })
  .chain((all) => fc.tuple(...all.map(givenBy)));
const model = fc.stringMatching(/^[a-z]{3,9}\/[a-z0-9-]{3,12}$/);

const browser: Choice = { provider: "browser" };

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

const signInAtom = fn(
  Effect.fnUntraced(function* (given: typeof OwnKey.Access.Encoded, get) {
    yield* keepAccount(yield* Schema.decodeEffect(OwnKey.Access)(given), get);
  }),
);

/** A tab where one signs in at these providers, one after the other. */
async function signedInAt(all: ReadonlyArray<typeof OwnKey.Access.Encoded>) {
  const registry = make();
  registry.mount(signInAtom);
  registry.mount(signOutAtom);
  for (const given of all) {
    registry.set(signInAtom, given);
    await vi.waitFor(
      () => expect(registry.get(signInAtom).waiting).toBe(false),
      { interval: 1 },
    );
  }
  const signOut = async (provider: OwnKey.ProviderId) => {
    registry.set(signOutAtom, provider);
    await vi.waitFor(
      () =>
        expect(
          registry
            .get(keptAtom)
            .accounts.some((account) => account.provider === provider),
        ).toBe(false),
      { interval: 1 },
    );
  };
  return { registry, signOut };
}

describe("the accounts of the person", () => {
  it("are kept with the choice of a model, until one signs out", () =>
    fc.assert(
      fc.asyncProperty(several, model, async (all, wanted) => {
        stored.clear();
        const { registry, signOut } = await signedInAt(all);
        const last = all.at(-1)?.provider ?? "openrouter";
        expect(registry.get(keptAtom).chosen).toMatchObject({
          provider: last,
          model: OwnKey.providers[last].models[0].id,
        });
        const chosen = { provider: last, model: wanted, name: wanted };
        registry.set(chooseModelAtom, chosen);
        const { accounts, chosen: kept } = await Effect.runPromise(readKept);
        expect(kept).toEqual(chosen);
        expect(accounts.map(({ provider }) => provider)).toEqual(
          all.map(({ provider }) => provider),
        );
        for (const { key } of all) {
          expect([...stored.values()].join()).not.toContain(key);
        }
        for (const { provider, access } of accounts) {
          await Effect.runPromise(openAccess(access));
          await signOut(provider);
          const failed = await Effect.runPromise(
            Effect.flip(openAccess(access)),
          );
          expect(failed.reason).toBe("refused");
        }
        expect([...stored]).toEqual([]);
      }),
      { numRuns: 30 },
    ));

  it("take the place of the one before at the same provider", () =>
    fc.assert(
      fc.asyncProperty(id.chain(givenBy), async (given) => {
        stored.clear();
        const { registry } = await signedInAt([given]);
        const [before] = registry.get(keptAtom).accounts;
        const { registry: again } = await signedInAt([given]);
        const { accounts } = again.get(keptAtom);
        expect(accounts).toHaveLength(1);
        expect(accounts[0]?.access).not.toBe(before?.access);
        const gone = Effect.flip(openAccess(before?.access ?? ""));
        expect((await Effect.runPromise(gone)).reason).toBe("refused");
      }),
      { numRuns: 20 },
    ));

  it("are not the keys that Fade once kept, which are erased", () =>
    fc.assert(
      fc.asyncProperty(id.chain(givenBy), async (old) => {
        stored.clear();
        stored.set(oldKeysPlace, JSON.stringify({ access: [old] }));
        expect((await Effect.runPromise(readKept)).accounts).toEqual([]);
        await Effect.runPromise(eraseOldKeys);
        expect([...stored]).toEqual([]);
      }),
    ));
});

describe("an assistant on the computer", () => {
  const assistant = fc.constantFrom(...Messages.AssistantId.literals);

  it("answers once chosen, until it is disconnected, without the accounts", () =>
    fc.assert(
      fc.asyncProperty(several, assistant, async (keys, provider) => {
        stored.clear();
        const { registry } = await signedInAt(keys);
        const { accounts } = registry.get(keptAtom);
        registry.mount(answererAtom("en"));
        registry.set(useCompanionAtom, "on");
        registry.set(chooseModelAtom, { provider });
        // Nobody is signed in here, so there is no key to reach it with.
        expect(registry.get(answererAtom("en"))).toEqual({
          ...{ _tag: "Assistant", assistant: provider, state: "away" },
        });
        registry.set(letLookAtom, { provider, may: "look" });
        expect(await Effect.runPromise(readKept)).toMatchObject({
          ...{ chosen: { provider }, lookers: [provider], companion: "on" },
        });
        registry.set(useCompanionAtom, "off");
        expect(registry.get(keptAtom)).toMatchObject({
          chosen: null,
          accounts,
        });
        expect(registry.get(answererAtom("en"))._tag).not.toBe("Assistant");
      }),
      { numRuns: 20 },
    ));
});

describe("the model that answers", () => {
  it("is the chosen one, and else that of the device before any other", () =>
    fc.assert(
      fc.asyncProperty(
        several,
        model,
        fc.constantFrom("available", "downloadable", "unavailable"),
        fc.boolean(),
        async (keys, wanted, state, isBrowser) => {
          vi.stubGlobal("LanguageModel", {
            availability: () => Promise.resolve(state),
          });
          const { registry, signOut } = await signedInAt(keys);
          const answerer = () => registry.get(answererAtom("en"));
          registry.mount(answererAtom("en"));
          const settled = () =>
            vi.waitFor(() => expect(answerer()._tag).not.toBe("Waiting"), {
              interval: 1,
            });
          const [first] = keys;
          const { provider } = first ?? { provider: "openrouter" as const };
          registry.set(
            chooseModelAtom,
            isBrowser ? browser : { provider, model: wanted, name: wanted },
          );
          await settled();
          if (isBrowser && state === "available") {
            expect(answerer()).toEqual({ _tag: "BuiltIn" });
          } else {
            const expected = isBrowser
              ? OwnKey.providers[provider].models[0].id
              : wanted;
            expect(answerer()).toMatchObject({
              ...{ _tag: "Provider", account: { provider }, model: expected },
            });
          }
          for (const { provider: one } of keys) await signOut(one);
          await settled();
          expect(answerer()).toEqual(
            state === "available"
              ? { _tag: "BuiltIn" }
              : { _tag: "None", canGet: state === "downloadable" },
          );
        },
      ),
      { numRuns: 30 },
    ));
});
