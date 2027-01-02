// @vitest-environment node
import type { LiveModule } from "./live-modules";
import { anyCapability } from "@shikanime-studio/modules/testings/capability";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { abilitiesAtom, toldToolsAtom } from "../assistant/ability-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { addLiveAtom, forgetLiveAtom, idOf, liveSwitch } from "./live-modules";
import { liveOfTool, liveToolsAtom } from "./live-tools";

const toolName = fc.stringMatching(/^[a-z][a-z0-9_]{0,39}$/);

const anyModule = fc
  .record({
    id: fc.stringMatching(/^[a-z][a-z0-9]{2,39}$/),
    needs: fc.array(anyCapability, { maxLength: 5 }),
    names: fc.uniqueArray(toolName, { maxLength: 5 }),
  })
  .map(({ id, needs, names }): LiveModule => ({
    source: "",
    declaration: {
      ...{ id, label: id, needs },
      tools: names.map((name) => ({
        ...{ name, hint: name, takes: { much: { min: 0, max: 1 } } },
      })),
    },
  }));

const anyModules = fc.uniqueArray(anyModule, {
  ...{ selector: idOf, maxLength: 4 },
});

describe("tools of modules", () => {
  it("are told to assistants, each found by its name", async () => {
    await fc.assert(
      fc.property(anyModules, (all) => {
        const registry = make();
        for (const live of all) registry.set(addLiveAtom, live);
        const told = new Set(
          registry.get(toldToolsAtom).map(({ name }) => name),
        );
        const tools = registry.get(liveToolsAtom);
        const count = all.flatMap((live) => live.declaration.tools ?? []);
        expect(new Set(tools.map(({ id }) => id)).size).toBe(count.length);
        for (const { id, edits, ofModule } of tools) {
          expect(told.has(id)).toBe(true);
          const { needs } = liveOfTool(all, id)!.declaration;
          const tags = needs.map(({ _tag }) => _tag);
          // Whoever may only look gets no tool that could edit.
          expect(edits).toBe(tags.includes("edit"));
          const looks = tags.includes("look") || tags.includes("know");
          expect(ofModule?.looks).toBe(looks);
        }
        for (const live of all) registry.set(forgetLiveAtom, idOf(live));
      }),
      { numRuns: 30 },
    );
  });

  it("are gone while their module is off", async () => {
    await fc.assert(
      fc.property(anyModule, (live) => {
        const registry = make();
        registry.set(addLiveAtom, live);
        const switched = (isOn: boolean) =>
          registry.set(switchPluginAtom, { id: liveSwitch(idOf(live)), isOn });
        const before = registry.get(liveToolsAtom);
        switched(false);
        expect(registry.get(liveToolsAtom)).toEqual([]);
        switched(true);
        // The same ones, as others would begin a new chat.
        expect(registry.get(liveToolsAtom)).toEqual(before);
        for (const tool of registry.get(liveToolsAtom)) {
          expect(registry.get(abilitiesAtom)).toContain(tool);
        }
        registry.set(forgetLiveAtom, idOf(live));
      }),
      { numRuns: 30 },
    );
  });
});
