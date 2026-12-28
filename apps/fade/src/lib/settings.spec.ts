import type { Settings } from "./settings";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_KEYMAP,
  readKeymaps,
  readSettings,
  settingActionAtom,
  takeOldTheme,
} from "./settings";
import { grids } from "./workspace/grid.arbitrary";

afterEach(() => localStorage.clear());

const arrangement = fc.record({
  left: fc.array(fc.string()),
  right: fc.array(fc.string()),
  bottom: fc.array(fc.string()),
});
/** Of any panel, also of one that this Fade does not have. */
const panels = fc.dictionary(fc.constantFrom("tools", "future"), fc.boolean());

const places = fc.constantFrom("library", "edit", "future");

const settings: fc.Arbitrary<Settings> = fc.record(
  {
    openGroups: fc.dictionary(fc.string(), fc.boolean()),
    sidebarSectionCollapsedCrop: fc.boolean(),
    collapsedModules: fc.array(fc.string()),
    panels,
    arrangement,
    layouts: fc.dictionary(places, grids),
    savedLayouts: fc.dictionary(
      places,
      fc.array(fc.record({ name: fc.string(), grid: grids }), { maxLength: 3 }),
    ),
  },
  { requiredKeys: [] },
);
const keymap = fc.record(
  { navigateNext: fc.string(), selectLast: fc.string() },
  { requiredKeys: [] },
);

/** As earlier builds stored it: one wrapped entry for each. */
const wrap = (entries: object, id: string, value: string) =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(entries).map(([name, data]) => [
        `s:${name}`,
        { versionKey: "1", data: { [id]: name, [value]: data } },
      ]),
    ),
  );

describe("what is remembered between visits", () => {
  it("is what was set", async () => {
    await fc.assert(
      fc.property(settings, (chosen) => {
        localStorage.clear();
        const registry = makeRegistry();
        for (const [id, value] of Object.entries(chosen)) {
          registry.set(settingActionAtom, { _tag: "set", id, value } as never);
        }
        expect(readSettings()).toMatchObject(chosen);
      }),
    );
  });

  it("is still read from how earlier builds stored it", async () => {
    await fc.assert(
      fc.property(settings, keymap, (chosen, keys) => {
        localStorage.setItem("fade-settings", wrap(chosen, "id", "value"));
        localStorage.setItem("fade-keymaps", wrap(keys, "command", "key"));
        expect(readSettings()).toEqual(chosen);
        expect(readKeymaps()).toEqual({ ...DEFAULT_KEYMAP, ...keys });
      }),
    );
  });

  it("keeps what another Fade put there, and loses nothing else to it", async () => {
    const unread = fc.constantFrom(
      { scopes: "all" },
      { panels: { versions: "maybe" } },
      { arrangement: { left: [1], right: [], bottom: [] } },
      { layouts: { edit: { _tag: "line", axis: "around", parts: [] } } },
      { notYet: [1, 2] },
    );
    await fc.assert(
      fc.property(settings, unread, fc.boolean(), (chosen, other, isOpen) => {
        const stored = { ...chosen, ...other };
        localStorage.setItem("fade-settings", JSON.stringify(stored));
        const known = Object.fromEntries(
          Object.entries(chosen).filter(([field]) => !(field in other)),
        );
        expect(readSettings()).toEqual(known);

        const id = "sidebarSectionCollapsedInfo";
        const registry = makeRegistry();
        registry.set(settingActionAtom, { _tag: "set", id, value: isOpen });
        expect(JSON.parse(localStorage.getItem("fade-settings")!)).toEqual({
          ...stored,
          [id]: isOpen,
        });
      }),
    );
  });

  it("gives up an old theme once, and nothing else with it", async () => {
    const theme = fc.option(fc.constantFrom("light", "dark", "sepia", 1), {
      nil: undefined,
    });
    await fc.assert(
      fc.property(settings, theme, (chosen, old) => {
        localStorage.setItem(
          "fade-settings",
          JSON.stringify({ ...chosen, theme: old }),
        );
        const isTheme = old === "light" || old === "dark";
        expect(takeOldTheme()).toBe(isTheme ? old : undefined);
        expect(takeOldTheme()).toBeUndefined();
        expect(readSettings()).toEqual(chosen);
      }),
    );
  });

  it("is the defaults when it cannot be read", async () => {
    const text = fc.oneof(fc.string(), fc.json());
    await fc.assert(
      fc.property(text, (stored) => {
        localStorage.setItem("fade-settings", stored);
        localStorage.setItem("fade-keymaps", stored);
        expect(readSettings()).toEqual({});
        expect(readKeymaps()).toEqual(DEFAULT_KEYMAP);
      }),
    );
  });
});
