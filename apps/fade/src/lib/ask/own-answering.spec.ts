// @vitest-environment node
import type { Kept } from "./accounts";
import { Messages } from "@shikanime-studio/companion";
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Exit } from "effect";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answeringAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { Answerer } from "./answerer";
import { answeringSwitch } from "./answering";
import { answererAtom } from "./ask-model";
import { openModel } from "./open-model";
import { answeringOf, ownAnswering } from "./own-answering";

vi.mock("../database", () => import("../../testings/database"));
afterEach(() => vi.unstubAllGlobals());

const ids = ownAnswering.map(({ id }) => id);
const some = fc.subarray(ids);
const provider = fc.constantFrom(...OwnKey.ProviderId.literals);
const assistant = fc.constantFrom(...Messages.AssistantId.literals);
const model = fc.stringMatching(/^[a-z]{3,9}\/[a-z0-9-]{3,12}$/);

const chosen: fc.Arbitrary<Kept["chosen"]> = fc.oneof(
  fc.constant(null),
  fc.constant({ provider: "browser" as const }),
  assistant.map((one) => ({ provider: one })),
  fc.record({ provider, model, name: model }),
);
const kept: fc.Arbitrary<Kept> = fc.record({
  chosen,
  accounts: fc
    .uniqueArray(provider)
    .map((all) => all.map((one) => ({ provider: one, access: one }))),
});

const anyAnswerer: fc.Arbitrary<Answerer> = fc.oneof(
  fc.constant(Answerer.Waiting()),
  fc.constant(Answerer.BuiltIn()),
  fc.boolean().map((canGet) => Answerer.None({ canGet })),
  assistant.map((one) =>
    Answerer.Assistant({ assistant: one, state: "ready" }),
  ),
  fc.tuple(provider, model).map(([one, name]) =>
    Answerer.Provider({
      account: { provider: one, access: one },
      ...{ model: name, name },
    }),
  ),
);

/** A page whose browser has a model, with these accounts and that choice. */
function pageWith(was: Kept) {
  const stored = new Map([["fade-accounts", JSON.stringify(was)]]);
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, text: string) => stored.set(name, text),
    removeItem: (name: string) => stored.delete(name),
  });
  vi.stubGlobal("LanguageModel", {
    availability: () => Promise.resolve("available"),
  });
  const registry = make();
  registry.mount(answererAtom("en"));
  registry.mount(answeringAtom);
  return registry;
}

describe("what can answer in Ask", () => {
  it("is only what is on, and someone answers if the browser's may", () =>
    fc.assert(
      fc.asyncProperty(kept, some, async (was, off) => {
        const registry = pageWith(was);
        for (const id of off) {
          registry.set(switchPluginAtom, {
            id: answeringSwitch(id),
            isOn: false,
          });
        }
        const answerer = () => registry.get(answererAtom("en"));
        await vi.waitFor(() => expect(answerer()._tag).not.toBe("Waiting"), {
          interval: 1,
        });
        const on = ids.filter((id) => !off.includes(id));
        expect(registry.get(answeringAtom).map(({ id }) => id)).toEqual(on);
        const has = answeringOf(answerer());
        if (has === null) expect(on).not.toContain("browser");
        else expect(on).toContain(has);
        registry.dispose();
      }),
      { numRuns: 60 },
    ));

  it("comes back with the choice of the person once it is on again", () =>
    fc.assert(
      fc.asyncProperty(model, async (wanted) => {
        const registry = pageWith({
          accounts: [{ provider: "openrouter", access: "a" }],
          chosen: { provider: "openrouter", model: wanted, name: wanted },
        });
        const tag = () => registry.get(answererAtom("en"))._tag;
        const id = answeringSwitch("openrouter");
        registry.set(switchPluginAtom, { id, isOn: false });
        await vi.waitFor(() => expect(tag()).toBe("BuiltIn"), { interval: 1 });
        registry.set(switchPluginAtom, { id, isOn: true });
        expect(registry.get(answererAtom("en"))).toMatchObject({
          ...{ _tag: "Provider", model: wanted },
        });
        registry.dispose();
      }),
      { numRuns: 20 },
    ));
});

describe("openModel", () => {
  it("fails without the module of who answers, and asks no other", () =>
    fc.assert(
      fc.asyncProperty(anyAnswerer, some, async (answerer, on) => {
        const modules = ownAnswering.filter(({ id }) => on.includes(id));
        const id = answeringOf(answerer);
        fc.pre(id === null || !on.includes(id));
        const exit = await Effect.runPromiseExit(
          Effect.scoped(
            openModel(modules, answerer, { language: "en", secret: null }),
          ),
        );
        expect(Exit.isFailure(exit)).toBe(true);
      }),
    ));
});
