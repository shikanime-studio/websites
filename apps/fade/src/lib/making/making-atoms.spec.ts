// @vitest-environment node
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answeringSwitch } from "../ask/answering";
import { answererAtom } from "../ask/ask-model";
import { BrowserId, ownAnswering } from "../ask/own-answering";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { askChangeAtom, makingAtom } from "./making-atoms";

const others = ownAnswering
  .map(({ id }) => id)
  .filter((id) => id !== BrowserId)
  .map(answeringSwitch);

/** A model that is asked, and answers only when it is told to. */
function slowBrowser() {
  let asked = () => {};
  let answer = (_: string) => {};
  const isAsked = new Promise<void>((resolve) => (asked = resolve));
  const prompt = () =>
    new Promise<string>((resolve) => {
      answer = resolve;
      asked();
    });
  vi.stubGlobal("LanguageModel", {
    availability: () => Promise.resolve("available"),
    create: () => Promise.resolve({ prompt, destroy: () => {} }),
  });
  return { isAsked, answer: (text: string) => answer(text) };
}

const reply = (code: string) =>
  JSON.stringify({
    calls: [{ tool: "change_effect", input: { code, said: "", shown: {} } }],
    say: "",
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("asking for a change of an effect", { timeout: 60_000 }, () => {
  it("ends at once when the one that answers is switched off", () =>
    fc.assert(
      fc.asyncProperty(
        fc.string(),
        fc.subarray(others),
        async (code, alsoOff) => {
          const model = slowBrowser();
          const registry = make();
          registry.mount(answererAtom("en"));
          registry.mount(askChangeAtom("one"));
          const switchOff = (id: string) =>
            registry.set(switchPluginAtom, { id, isOn: false });
          const now = () => registry.get(makingAtom("one")).now;
          await vi.waitFor(() =>
            expect(registry.get(answererAtom("en"))._tag).toBe("BuiltIn"),
          );
          registry.set(askChangeAtom("one"), {
            ...{ text: "Red", language: "en" },
            subject: {
              ...{ source: code, shown: {} },
              ...{ key: undefined, credit: undefined },
            },
          });
          await model.isAsked;
          // Another one that is switched off changes nothing.
          alsoOff.forEach(switchOff);
          await new Promise((go) => setTimeout(go, 20));
          expect(now()).toMatchObject({ _tag: "Working" });

          switchOff(answeringSwitch(BrowserId));
          const ended = { _tag: "Failed", ending: "missing" };
          await vi.waitFor(() => expect(now()).toMatchObject(ended));
          model.answer(reply(code));
          await new Promise((go) => setTimeout(go, 20));
          expect(now()).toMatchObject(ended);
          expect(registry.get(makingAtom("one")).drafts).toEqual([]);
        },
      ),
      { numRuns: 8 },
    ));
});
