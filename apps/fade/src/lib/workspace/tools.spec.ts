import type { FileItem } from "../photos/fs";
import type { AtHand, Tool } from "./tools";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { addedAtom, toolsAtom } from "../plugins/plugin-atoms";
import { plugins } from "../plugins/plugins";
import { switchPluginAtom } from "../plugins/switch-atoms";
import {
  allToolsOf,
  compareTools,
  ownToolsAtom,
  phoneToolOf,
  StepToolId,
  toolsInGroup,
  toolsOf,
} from "./tools";
import { hasSteps, Workspaces } from "./workspaces";

afterEach(() => localStorage.clear());

const file: FileItem = {
  ...{ id: "a", key: "a", isKeyFixed: true, name: "a", size: 1, modifiedAt: 0 },
  ...{ read: Effect.succeed(new File([], "a")), sidecars: [] },
  mimeType: undefined,
};

const modules = plugins.map(({ id }) => id);

/** Tools of different orders, some of them for a module of Fade. */
const tools = fc
  .uniqueArray(
    fc.record({
      order: fc.nat(100),
      workspaces: fc.subarray([...Workspaces], { minLength: 1 }),
      module: fc.option(fc.constantFrom(...modules), { nil: undefined }),
      isForLayer: fc.boolean(),
      isForDrive: fc.boolean(),
      isForPhone: fc.boolean(),
      isForFile: fc.boolean(),
    }),
    { selector: ({ order }) => order, maxLength: 8 },
  )
  .map((all) =>
    all.map(({ order, module, isForFile, ...rest }): Tool => ({
      ...{ id: `tool${String(order)}`, label: "info", order, ...rest },
      ...(module !== undefined && { module }),
      isFor: () => isForFile,
      render: () => null,
    })),
  );

const atHand: fc.Arbitrary<AtHand> = fc.record({
  hasLayer: fc.boolean(),
  hasMask: fc.boolean(),
  hasDrive: fc.boolean(),
  isPhone: fc.boolean(),
});

describe("toolsAtom", () => {
  it("has all but those of a module that is off, at once and once they run", async () => {
    await fc.assert(
      fc.asyncProperty(tools, fc.subarray(modules), async (all, off) => {
        localStorage.clear();
        const registry = makeRegistry();
        const stop = registry.mount(toolsAtom);
        registry.set(ownToolsAtom, all);
        for (const id of off)
          registry.set(switchPluginAtom, { id, isOn: false });
        const expected = all
          .filter(({ module }) => module === undefined || !off.includes(module))
          .sort((a, b) => a.order - b.order);
        expect(registry.get(toolsAtom)).toEqual(expected);
        await expect
          .poll(
            () =>
              AsyncResult.getOrElse(registry.get(addedAtom), () => null)?.tools,
            { interval: 1 },
          )
          .toEqual(expected);
        expect(registry.get(toolsAtom)).toEqual(expected);
        stop();
        registry.dispose();
      }),
      { numRuns: 30 },
    );
  });
});

describe("toolsOf", () => {
  it("shows a tool exactly where it is for, and when it has a use", async () => {
    await fc.assert(
      fc.property(
        tools,
        atHand,
        fc.constantFrom(...Workspaces),
        (all, now, workspace) => {
          const shown = toolsOf(workspace, all, file, now);
          for (const tool of all) {
            const isUseful =
              tool.workspaces.includes(workspace) &&
              (now.hasLayer || !tool.isForLayer) &&
              (now.hasMask || !tool.isForMask) &&
              (now.hasDrive || !tool.isForDrive) &&
              (now.isPhone || !tool.isForPhone) &&
              tool.isFor!(file);
            expect(shown.includes(tool)).toBe(isUseful);
          }
        },
      ),
    );
  });
});

describe("phoneToolOf", () => {
  it("opens the one that was taken, or one that changes something", async () => {
    const withSteps = tools.map((all): readonly Tool[] => [
      {
        ...{ id: StepToolId, label: "step", order: -1 },
        workspaces: Workspaces.filter(hasSteps),
        render: () => null,
      },
      ...all.sort(compareTools),
    ]);
    await fc.assert(
      fc.property(
        withSteps,
        fc.constantFrom(...Workspaces),
        fc.nat(100),
        (all, workspace, order) => {
          const there = allToolsOf(workspace, all);
          const taken = there.find((tool) => tool.order === order);
          const opened = phoneToolOf(workspace, all, `tool${String(order)}`);
          if (taken) {
            expect(opened).toBe(taken);
            return;
          }
          const [first] = there.filter(({ id }) => id !== StepToolId);
          expect(opened).toBe(first ?? there[0]);
        },
      ),
    );
  });
});

describe("toolsInGroup", () => {
  it("has the tools of the group in its order", async () => {
    await fc.assert(
      fc.property(tools, atHand, (all, now) => {
        const known = [...new Map(all.map((tool) => [tool.id, tool])).values()];
        const ids = known.map(({ id }) => id).reverse();
        const shown = toolsInGroup({ tools: ids }, known, file, now);
        expect(shown.map(({ id }) => id)).toEqual(
          ids.filter((id) =>
            known.some(
              (tool) =>
                tool.id === id &&
                tool.workspaces.some(
                  (one) => toolsOf(one, [tool], file, now).length > 0,
                ),
            ),
          ),
        );
      }),
    );
  });
});
