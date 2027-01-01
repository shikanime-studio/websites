import type { DeskAction } from "./desk-atoms";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PAGE_POLICY } from "../config";
import { settingsAtom } from "../settings";
import { currentDeskAtom, desksAtom } from "./desk-atoms";

const openFade = () => {
  const registry = makeRegistry();
  registry.set(settingsAtom, {});
  registry.mount(desksAtom);
  return registry;
};
type Fade = ReturnType<typeof openFade>;
const all = (fade: Fade) => [...fade.get(desksAtom).values()];

/** What the browser does in the other windows, which share its storage. */
const tellOthers = () =>
  window.dispatchEvent(new StorageEvent("storage", { key: null }));

const project = fc.constantFrom("one", "two", "three");
const nth = fc.nat({ max: 5 });
type Step = (fade: Fade) => DeskAction | undefined;
const ofNth =
  (at: number, act: (id: string) => DeskAction): Step =>
  (fade) => {
    const desks = all(fade);
    const desk = desks[at % Math.max(1, desks.length)];
    return desk && act(desk.id);
  };
const grid = { _tag: "space", panels: ["preview"] } as const;
const step: fc.Arbitrary<Step> = fc.oneof(
  project.map((project): Step => () => ({ _tag: "enter", project })),
  fc.constant<Step>(() => ({
    ...{ _tag: "start", start: "color", place: "edit", grid },
  })),
  fc.constant<Step>(() => ({ _tag: "leave" })),
  nth.map((at) => ofNth(at, (id) => ({ _tag: "close", id }))),
  fc
    .tuple(nth, fc.string())
    .map(([at, name]) => ofNth(at, (id) => ({ _tag: "rename", id, name }))),
  fc
    .tuple(nth, fc.uuid())
    .map(([at, photo]) =>
      ofNth(at, (id) => ({ _tag: "follow", id, at: { photo } })),
    ),
  project.map((project): Step => () => ({ _tag: "forget", project })),
);
const run = (fade: Fade, one: Step) => {
  const action = one(fade);
  if (action) fade.set(desksAtom, action);
};

describe("desksAtom", () => {
  it("is the same in every window, and after a reload", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(fc.boolean(), step)), (steps) => {
        localStorage.clear();
        const [first, second] = [openFade(), openFade()];
        for (const [isFirst, one] of steps) {
          run(isFirst ? first : second, one);
          tellOthers();
          expect(second.get(desksAtom)).toEqual(first.get(desksAtom));
        }
        const later = openFade();
        expect(later.get(desksAtom)).toEqual(first.get(desksAtom));
        for (const fade of [first, second, later]) fade.dispose();
      }),
    );
  });

  it("has a project in sight once it is entered, and no more than fit", async () => {
    await fc.assert(
      fc.property(fc.array(step, { maxLength: 20 }), project, (steps, of) => {
        localStorage.clear();
        const fade = openFade();
        for (const one of steps) run(fade, one);
        fade.set(desksAtom, { _tag: "enter", project: of });
        expect(fade.get(currentDeskAtom)?.project).toBe(of);
        const unnamed = all(fade).filter(({ name }) => name === undefined);
        expect(unnamed.length).toBeLessThanOrEqual(PAGE_POLICY.desks.most);

        fade.set(desksAtom, { _tag: "forget", project: of });
        expect(fade.get(currentDeskAtom)).toBeNull();
        expect(all(fade).some(({ project }) => project === of)).toBe(false);
        fade.dispose();
      }),
    );
  });
});
