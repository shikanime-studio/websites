// @vitest-environment node
import type { Tool } from "@shikanime-studio/harness";
import { Effect, Layer, Option, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { memoryPlace } from "../../testings/place";
import { EditsStore } from "../edits/edits-store";
import { assistantToolsAtom } from "../plugins/plugin-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { letLookAtom } from "./accounts";
import { ownTool } from "./ask-tools";
import { OnScreen, workAtom, workOn } from "./ask-work";
import { answerLookAtom, wantsToLookAtom } from "./looking";

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0]);
const photo = "secret-name.jpg";

const store = Layer.succeed(EditsStore, {
  savedElsewhere: Stream.empty,
  greet: () => Effect.void,
  keys: Effect.succeed(new Set<string>()),
  remove: () => Effect.void,
  load: () => Effect.succeed(Option.none()),
  save: () => Effect.void,
});

/** The tools as a model at a provider has them, before it may look. */
async function openTools() {
  const registry = registryWithTools();
  registry.set(openPlaceAtom, await memoryPlace([[photo, jpeg]]));
  registry.set(workAtom, workOn(photo, ""));
  const asker = { registry, provider: "openrouter" as const };
  const tools = await Effect.forEach(
    registry.get(assistantToolsAtom),
    (ability) => ownTool(ability, { description: "", inputSchema: {} }, asker),
  ).pipe(Effect.provide(store), Effect.runPromise);
  const use = (name: string, input: unknown) => {
    const tool = tools.find((one) => one.name === name);
    if (!tool) throw new Error(`There is no ${name}`);
    return Effect.runPromise(
      tool.run(input).pipe(
        Effect.match({
          onFailure: ({ message }) => `Refused: ${message}`,
          onSuccess: (said: string | Tool.Shown) =>
            typeof said === "string" ? said : said.text,
        }),
      ),
    );
  };
  return { registry, use };
}

const waits = (registry: Awaited<ReturnType<typeof openTools>>["registry"]) =>
  vi.waitFor(() => expect(registry.get(wantsToLookAtom)).toBe("openrouter"));

const looks = ["list_photos", "get_photo", "view_photo"];
const input = { photo: OnScreen };

describe("a model at a provider", () => {
  it("learns of no photo after a no, and asks only once", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom(...looks, "list_modules", "show_photo"), {
          ...{ minLength: 1, maxLength: 5 },
        }),
        async (names) => {
          const { registry, use } = await openTools();
          const first = use("get_photo", input);
          await waits(registry);
          registry.set(answerLookAtom, "no");
          const said = [await first];
          for (const name of names) said.push(await use(name, input));
          expect(registry.get(wantsToLookAtom)).toBeNull();
          expect(said.join()).not.toContain(photo);
          for (const [at, name] of names.entries()) {
            if (looks.includes(name)) expect(said[at + 1]).toMatch(/^Refused/);
          }
        },
      ),
      { numRuns: 20 },
    ));

  it("is told the names after a yes, which holds from then on", async () => {
    const { registry, use } = await openTools();
    const first = use("list_photos", {});
    await waits(registry);
    registry.set(answerLookAtom, "yes");
    expect(await first).toContain(photo);
    registry.set(workAtom, workOn(photo, ""));
    expect(await use("list_photos", {})).toContain(photo);
    // And until it is taken back in the settings.
    registry.set(letLookAtom, { provider: "openrouter", may: "ask" });
    const last = use("list_photos", {});
    await waits(registry);
    registry.set(answerLookAtom, "no");
    expect(await last).toMatch(/^Refused/);
  });

  it("can't use a photo by a name that it was not told", async () => {
    const { use } = await openTools();
    expect(await use("show_photo", { photo })).toMatch(/^Refused: Only/);
  });
});
