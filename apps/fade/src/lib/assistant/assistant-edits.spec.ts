// @vitest-environment node
import type { Reply, Request } from "@shikanime-studio/mcp";
import type { DraftCommand } from "../edits/edit-commands";
import type { PhotoEdits } from "../edits/edits";
import { expectBuilt } from "@shikanime-studio/design/testings/built-file";
import { Effect, Layer, Option, Stream } from "effect";
import { Tool } from "effect/ai";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { memoryPlace } from "../../testings/place";
import { DraftCommandSchema } from "../edits/edit-commands";
import { createEdits, currentFork, history, systemStamp } from "../edits/edits";
import { EditsStore } from "../edits/edits-store";
import { pluginIdsAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { answerAssistant } from "./assistant";
import { staleness } from "./assistant-edits";
import { askToExportAtom } from "./assistant-export-atoms";

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0]);
const names = ["a.jpg", "b.jpg", "c.jpg"];

interface State {
  readonly photo: string;
  readonly version: { readonly id: string; readonly label: string };
  readonly fork: { readonly id: string; readonly name: string };
}

async function openFolder() {
  const registry = registryWithTools();
  const place = await memoryPlace(names.map((name) => [name, jpeg]));
  registry.set(openPlaceAtom, place);
  const saved = new Map<string, PhotoEdits>();
  const store = Layer.succeed(EditsStore, {
    savedElsewhere: Stream.empty,
    greet: () => Effect.void,
    keys: Effect.sync(() => new Set(saved.keys())),
    remove: () => Effect.void,
    load: (key) => Effect.sync(() => Option.fromUndefinedOr(saved.get(key))),
    save: (key, edits) => Effect.sync(() => void saved.set(key, edits)),
  });
  const ask = (request: Omit<Request, "by">, canEdit = true): Promise<Reply> =>
    answerAssistant({ ...request, by: "Claude" }, registry, canEdit).pipe(
      Effect.provide(store),
      Effect.runPromise,
    );
  /** Asks for what must work, and answers with the state of the photo. */
  const edit = async (tool: string, input: unknown): Promise<State> => {
    const reply = await ask({ tool, input });
    if (reply._tag === "failure") throw new Error(reply.message);
    return reply.value as State;
  };
  const editsOf = (name: string) =>
    [...saved].find(([key]) => key.includes(name))?.[1];
  return { registry, ask, edit, editsOf };
}

const expose = (value: number): DraftCommand => ({
  ...{ _tag: "adjust", layer: "global", module: "light" },
  ...{ param: "exposure", value },
});

/** Steps of the slider, none of them where it starts. */
const exposures = fc.uniqueArray(
  fc.integer({ min: 1, max: 20 }).map((step) => step / 20),
  { minLength: 1, maxLength: 6 },
);

describe("the commands an assistant is told of", () => {
  it("are those that Fade has", async () => {
    // Run the tests with -u to write it again after a command has changed, then
    // `nix fmt`.
    const file = "../../../../../packages/mcp/src/apps/fade-commands.json";
    const schema = Tool.getJsonSchemaFromSchema(DraftCommandSchema);
    await expectBuilt(
      `${JSON.stringify(schema, null, 2)}\n`,
      new URL(file, import.meta.url),
    );
  });
});

describe("edit_photo", () => {
  it("adds one version for each call, in the assistant's name", async () => {
    await fc.assert(
      fc.asyncProperty(exposures, async (values) => {
        const { edit, editsOf } = await openFolder();
        let base: string | undefined;
        for (const value of values) {
          const { version } = await edit("edit_photo", {
            ...{ photo: "a.jpg", label: `To ${value}`, ...(base && { base }) },
            // What comes last counts, and it is still one version.
            commands: [expose(0), expose(value)],
          });
          expect(version.label).toBe(`To ${value}`);
          base = version.id;
        }
        const edits = editsOf("a.jpg")!;
        // Asked for again and again, it is in the one step that is there.
        expect(edits.draft).toHaveLength(1);
        expect(edits.draft[0]).toMatchObject({
          modules: { light: { exposure: values.at(-1) } },
        });
        const authors = history(edits).map(({ author }) => author?.name);
        expect(authors).toEqual([...values.map(() => "Claude"), undefined]);
      }),
      { numRuns: 25 },
    );
  });

  it("changes nothing with what the user switched off, and says so", async () => {
    const { registry, ask, editsOf } = await openFolder();
    const uses: ReadonlyArray<readonly [string, string, DraftCommand]> = [
      ["light", "Light", expose(1)],
      ["crop", "Crop", { _tag: "crop", patch: { angle: 2 } }],
      [
        "grain",
        "Grain",
        {
          ...{ _tag: "applyModules", layer: "global" },
          modules: { grain: { amount: 1 } },
        },
      ],
    ];
    const list = async () => {
      const reply = await ask({ tool: "list_modules", input: {} });
      return JSON.stringify(reply._tag === "answer" && reply.value);
    };
    for (const [id, label, command] of uses) {
      const request = {
        tool: "edit_photo",
        input: { photo: "a.jpg", commands: [command] },
      };
      expect(await list()).toContain(`"id":"${id}","label"`);
      registry.set(switchPluginAtom, { id, isOn: false });
      expect(await list()).not.toContain(`"id":"${id}","label"`);
      expect(await ask(request)).toMatchObject({
        _tag: "failure",
        message: expect.stringContaining(`${label} is switched off`),
      });
      expect(editsOf("a.jpg")).toBeUndefined();
    }
    for (const [id] of uses) registry.set(switchPluginAtom, { id, isOn: true });
    await expect
      .poll(() => registry.get(pluginIdsAtom))
      .toEqual(expect.arrayContaining(uses.map(([id]) => id)));
    const [, , command] = uses[0]!;
    const input = { photo: "a.jpg", commands: [command] };
    expect(await ask({ tool: "edit_photo", input })).toMatchObject({
      _tag: "answer",
    });
  });

  it("does all or nothing, and says which command was wrong", async () => {
    const wrong = fc.constantFrom<unknown>(
      expose(9000),
      { ...expose(0.1), layer: "gone" },
      { ...expose(0.1), parm: "exposure" },
      { _tag: "explode" },
      null,
    );
    await fc.assert(
      fc.asyncProperty(fc.nat(4), wrong, async (before, command) => {
        const { ask, editsOf } = await openFolder();
        const good = Array.from({ length: before }).fill(expose(0.5));
        const reply = await ask({
          tool: "edit_photo",
          input: { photo: "a.jpg", commands: [...good, command] },
        });
        expect(reply).toMatchObject({
          _tag: "failure",
          message: expect.stringContaining(`Command ${before + 1} `),
        });
        expect(editsOf("a.jpg")).toBeUndefined();
      }),
      { numRuns: 25 },
    );
  });

  it("refuses to go over edits that the assistant has not seen", async () => {
    const { ask, edit, editsOf } = await openFolder();
    const photo = "a.jpg";
    const first = await edit("edit_photo", { photo, commands: [expose(0.1)] });
    await edit("edit_photo", {
      ...{ photo, base: first.version.id, commands: [expose(0.2)] },
    });
    for (const base of [undefined, first.version.id, "gone"]) {
      const input = { photo, commands: [expose(0.3)], ...(base && { base }) };
      const reply = await ask({ tool: "edit_photo", input });
      expect(reply).toMatchObject({
        _tag: "failure",
        message: expect.stringContaining("get_photo"),
      });
    }
    expect(history(editsOf(photo)!)).toHaveLength(3);
    // Nothing was edited yet, so there is nothing to go over.
    expect(staleness(createEdits(systemStamp), undefined)).toBeNull();
  });
});

describe("the other tools that edit", () => {
  it("do nothing while the user lets the assistant look only", async () => {
    const { ask, registry, editsOf } = await openFolder();
    const inputs = {
      edit_photo: { photo: "a.jpg", commands: [expose(0.1)] },
      copy_edits: { from: "a.jpg", to: ["b.jpg"] },
      restore_version: { photo: "a.jpg", version: "x" },
      fork_photo: { photo: "a.jpg", version: "x" },
      export_photos: { photos: ["a.jpg"] },
    };
    for (const [tool, input] of Object.entries(inputs)) {
      expect(await ask({ tool, input }, false)).toMatchObject({
        _tag: "failure",
        message: expect.stringContaining("Look and edit"),
      });
    }
    expect(editsOf("a.jpg")).toBeUndefined();
    expect(registry.get(askToExportAtom)).toBeNull();
  });

  it("copy edits to every photo that can have them", async () => {
    const { ask, edit, editsOf } = await openFolder();
    await edit("edit_photo", { photo: "a.jpg", commands: [expose(0.4)] });
    const reply = await ask({
      tool: "copy_edits",
      input: { from: "a.jpg", to: ["b.jpg", "gone.jpg", "c.jpg", "b.jpg"] },
    });
    expect(reply).toMatchObject({
      _tag: "answer",
      value: {
        photos: [
          { photo: "b.jpg", version: { label: "Paste edits" } },
          { photo: "gone.jpg", problem: expect.stringContaining("gone.jpg") },
          { photo: "c.jpg", version: { label: "Paste edits" } },
        ],
      },
    });
    for (const name of ["b.jpg", "c.jpg"]) {
      const edits = editsOf(name)!;
      expect(edits.draft[0]).toMatchObject({
        modules: { light: { exposure: 0.4 } },
      });
      expect(history(edits)[0]?.author?.name).toBe("Claude");
    }
  });

  it("return to a version, and fork, without losing what was there", async () => {
    const { ask, edit, editsOf } = await openFolder();
    const photo = "a.jpg";
    const first = await edit("edit_photo", { photo, commands: [expose(0.1)] });
    const base = first.version.id;
    await edit("edit_photo", { photo, base, commands: [expose(0.2)] });

    const back = await edit("restore_version", { photo, version: base });
    expect(back.version).toEqual(first.version);
    const shown = editsOf(photo)!;
    // Nothing is added, and the newer version stays.
    expect(history(shown)).toHaveLength(3);

    const fork = await edit("fork_photo", { photo, version: base });
    expect(fork.fork.name).toBe("Fork 1");
    const main = shown.forks[0]!.id;
    const again = await edit("fork_photo", { photo, fork: main });
    expect(again.version.id).toBe(history(shown)[0]!.id);
    expect(currentFork(editsOf(photo)!).id).toBe(main);

    for (const wrong of [{}, { version: base, fork: main }, { fork: "x" }]) {
      const input = { photo, ...wrong };
      const reply = await ask({ tool: "fork_photo", input });
      expect(reply._tag).toBe("failure");
    }
  });

  it("only ask the user to export, one request at a time", async () => {
    const { ask, registry } = await openFolder();
    const input = { photos: ["a.jpg", "b.jpg", "a.jpg"], longEdge: 2048 };
    const reply = await ask({ tool: "export_photos", input });
    expect(reply).toMatchObject({ _tag: "answer", value: { asked: 2 } });
    expect(registry.get(askToExportAtom)).toMatchObject({
      by: "Claude",
      items: [{ name: "a.jpg" }, { name: "b.jpg" }],
      options: { type: "image/jpeg", longEdge: 2048 },
    });
    expect(await ask({ tool: "export_photos", input })).toMatchObject({
      _tag: "failure",
    });
  });
});
