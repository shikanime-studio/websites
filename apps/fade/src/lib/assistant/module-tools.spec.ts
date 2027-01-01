// @vitest-environment node
import type { Reply } from "@shikanime-studio/mcp";
import type { PhotoEdits } from "../edits/edits";
import { Effect, Layer, Option, Schema, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { memoryPlace } from "../../testings/place";
import { layersIn } from "../edits/edit-graph";
import { EditsStore } from "../edits/edits-store";
import { plugins as allPlugins } from "../plugins/plugins";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { toldToolsAtom } from "./ability-atoms";
import { answerAssistant } from "./assistant";
import { moduleOfTool, moduleToolId } from "./module-tools";

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0]);
const photo = "a.jpg";

async function openPhoto() {
  const registry = registryWithTools();
  registry.set(openPlaceAtom, await memoryPlace([[photo, jpeg]]));
  let saved: PhotoEdits | undefined;
  const store = Layer.succeed(EditsStore, {
    savedElsewhere: Stream.empty,
    greet: () => Effect.void,
    keys: Effect.succeed(new Set<string>()),
    remove: () => Effect.void,
    load: () => Effect.sync(() => Option.fromUndefinedOr(saved)),
    save: (_, edits) => Effect.sync(() => void (saved = edits)),
  });
  const ask = (tool: string, input: unknown, canEdit = true): Promise<Reply> =>
    answerAssistant({ tool, input, by: "Claude" }, registry, canEdit).pipe(
      Effect.provide(store),
      Effect.runPromise,
    );
  return { registry, ask, edits: () => saved };
}

/** A fill is no tool of an assistant: who pays for it makes it on the screen. */
const plugins = allPlugins.filter(({ kind }) => kind !== "patch");

/** A module, one of its sliders, and somewhere on it or past its ends. */
const moves = fc.constantFrom(...plugins).chain((module) =>
  fc
    .constantFrom(...Object.entries(module.params))
    .chain(([param, { min, max, step }]) =>
      fc.record({
        module: fc.constant(module),
        param: fc.constant(param),
        value: fc
          .integer({ min: -3, max: Math.round((max - min) / step) + 3 })
          .map((at) => min + at * step),
      }),
    ),
);

const Described = Schema.Struct({
  properties: Schema.Struct({
    settings: Schema.Struct({
      properties: Schema.Record(Schema.String, Schema.Unknown),
    }),
  }),
});

describe("the tools of the modules", () => {
  it("are told with every slider, for those that are on", async () => {
    await fc.assert(
      fc.asyncProperty(fc.subarray([...plugins]), async (off) => {
        const registry = registryWithTools();
        const stop = registry.mount(toldToolsAtom);
        for (const { id } of off) {
          registry.set(switchPluginAtom, { id, isOn: false });
        }
        const on = plugins.filter((module) => !off.includes(module));
        const told = registry.get(toldToolsAtom);
        expect(told.map(({ name }) => name).sort()).toEqual(
          on.map(moduleToolId).sort(),
        );
        for (const { name, inputSchema } of told) {
          const { properties } =
            Schema.decodeUnknownSync(Described)(inputSchema);
          expect(Object.keys(properties.settings.properties)).toEqual(
            Object.keys(moduleOfTool(name)!.params),
          );
        }
        stop();
        registry.dispose();
      }),
      { numRuns: 20 },
    );
  });

  it("move a slider within its range, and refuse to go past it", async () => {
    await fc.assert(
      fc.asyncProperty(moves, async ({ module, param, value }) => {
        const { registry, ask, edits } = await openPhoto();
        const { min, max } = module.params[param]!;
        const reply = await ask(moduleToolId(module), {
          photo,
          settings: { [param]: value },
        });
        if (value < min || value > max) {
          expect(reply._tag).toBe("failure");
          expect(edits()).toBeUndefined();
        } else if (reply._tag === "answer") {
          // Where it is already, there is nothing to save.
          const now = layersIn(edits()?.draft ?? [])
            .map(({ modules }) => modules[module.id]?.[param])
            .find((set) => set !== undefined);
          expect(now ?? module.params[param]!.default).toBe(value);
        } else {
          // Half a quarter turn, which only the command knows of.
          expect(reply.message).toContain("whole number");
        }
        registry.dispose();
      }),
      { numRuns: 60 },
    );
  });

  it("change nothing for one who may only look, or while switched off", async () => {
    await fc.assert(
      fc.asyncProperty(moves, async ({ module, param }) => {
        const { registry, ask, edits } = await openPhoto();
        const settings = { [param]: module.params[param]!.default };
        const tool = moduleToolId(module);
        const looking = await ask(tool, { photo, settings }, false);
        expect(looking).toMatchObject({
          message: expect.stringContaining("look only"),
        });
        registry.set(switchPluginAtom, { id: module.id, isOn: false });
        const off = await ask(tool, { photo, settings });
        expect(off).toMatchObject({
          message: expect.stringContaining(`switched ${module.label} off`),
        });
        expect(edits()).toBeUndefined();
        registry.dispose();
      }),
      { numRuns: 20 },
    );
  });

  it("take no settings that the module does not have, and need one", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...plugins),
        fc.dictionary(fc.string(), fc.double({ noNaN: true })),
        async (module, others) => {
          const { registry, ask, edits } = await openPhoto();
          const settings = Object.fromEntries(
            Object.entries(others).filter(
              ([name]) => !Object.hasOwn(module.params, name),
            ),
          );
          const reply = await ask(moduleToolId(module), { photo, settings });
          expect(reply._tag).toBe("failure");
          expect(edits()).toBeUndefined();
          registry.dispose();
        },
      ),
      { numRuns: 30 },
    );
  });
});
