import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Effect } from "effect";
import {
  getResult,
  make as makeRegistry,
} from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { switchPluginAtom } from "../plugins/switch-atoms";
import {
  actionsOnAtom,
  actionSwitch,
  installActionAtom,
  ownActionsAtom,
} from "./own-actions";

beforeEach(() => localStorage.clear());

const sourceOf = (label: string) => `import { EditAction } from "fade";
export default EditAction.make({
  id: "mine",
  label: ${JSON.stringify(label)},
  run: ({ photos }) => photos.map(() => undefined),
});`;

/** Ends once it is added, however long the sealed worker takes to start. */
const installed = (registry: AtomRegistry) =>
  Effect.runPromise(
    getResult(registry, installActionAtom, { suspendOnWaiting: true }),
  );

const id = fc.constantFrom("dawn", "dusk", "noon");
const turn = fc.oneof(
  fc.record({
    _tag: fc.constant("add" as const),
    id,
    label: fc.stringMatching(/^[A-Z][a-z]{0,8}$/),
  }),
  fc.record({ _tag: fc.constant("forget" as const), id }),
  fc.record({ _tag: fc.constant("switch" as const), id, isOn: fc.boolean() }),
);

/** What is there after each turn, told without any of Fade's own code. */
interface Kept {
  readonly id: string;
  readonly label: string;
  readonly isOn: boolean;
}

describe("the actions someone added", () => {
  it("are what they added and did not delete, on unless switched off", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(turn, { maxLength: 8 }), async (turns) => {
        localStorage.clear();
        const registry = makeRegistry();
        // As in Fade, where the menu reads them for as long as it is open.
        registry.mount(installActionAtom);
        registry.mount(actionsOnAtom);
        let kept: readonly Kept[] = [];
        for (const turn of turns) {
          const { id } = turn;
          const old = kept.find((one) => one.id === id);
          if (turn._tag === "add") {
            const { label } = turn;
            registry.set(installActionAtom, { id, source: sourceOf(label) });
            await installed(registry);
            kept = old
              ? kept.map((one) => (one === old ? { ...one, label } : one))
              : [...kept, { id, label, isOn: true }];
          } else if (turn._tag === "forget") {
            registry.set(ownActionsAtom, id);
            kept = kept.filter((one) => one !== old);
          } else {
            const { isOn } = turn;
            registry.set(switchPluginAtom, { id: actionSwitch(turn), isOn });
            kept = kept.map((one) => (one === old ? { ...one, isOn } : one));
          }
        }
        const said = (all: typeof kept) =>
          all.map(({ id, label }) => ({ id, label }));
        const read = (atom: typeof ownActionsAtom | typeof actionsOnAtom) =>
          registry
            .get(atom)
            .map(({ id, declaration: { label } }) => ({ id, label }));
        expect(read(ownActionsAtom)).toEqual(said(kept));
        expect(read(actionsOnAtom)).toEqual(said(kept.filter((k) => k.isOn)));
        registry.dispose();
      }),
      { numRuns: 15 },
    );
  });

  it("are left as they were by a text that is no action", async () => {
    const registry = makeRegistry();
    const stop = registry.mount(installActionAtom);
    registry.set(installActionAtom, { id: "dawn", source: "export default 1" });
    await expect(installed(registry)).rejects.toThrow();
    expect(registry.get(ownActionsAtom)).toEqual([]);
    stop();
    registry.dispose();
  });
});
