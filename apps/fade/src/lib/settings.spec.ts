import type { Settings } from "./settings";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_KEYMAP,
  readKeymaps,
  readSettings,
  settingActionAtom,
} from "./settings";

afterEach(() => localStorage.clear());

const settings: fc.Arbitrary<Settings> = fc.record(
  {
    theme: fc.constantFrom("dark", "light"),
    sidebarSectionCollapsedCrop: fc.boolean(),
    collapsedModules: fc.array(fc.string()),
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
