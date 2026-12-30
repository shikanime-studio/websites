import type { RenderPlugin } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { EditsStore } from "../edits/edits-store";
import { Tool } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { moduleTool } from "../assistant/module-tools";
import { shownVersion } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";

/**
 * The tools of the modules, for a model that only knows the photo on screen. It
 * names sliders and nothing else: which photo, and what the edit goes on from,
 * is known here.
 */

/** What an ask is at work on. */
export interface Work {
  readonly photo: string;
  /** The version that its last edit made, or that it began with. */
  readonly base: string;
  /** Whether the person edited the photo meanwhile, which ends the ask. */
  readonly who: "assistant" | "person";
}

export const workAtom = keepAlive(
  make<Work>({ photo: "", base: "", who: "assistant" }),
);

/** What a slider is set to, by its name. */
export const Sliders = Schema.Record(Schema.String, Schema.Finite);

const Edited = Schema.Struct({
  version: Schema.Struct({ id: Schema.String }),
});

/** The version of the photo that is on screen, if one is. */
const versionShown = (registry: AtomRegistry): string | undefined => {
  const active = registry.get(activeEditsAtom);
  return active ? shownVersion(active.edits).id : undefined;
};

const refused = ({ message }: { readonly message: string }) =>
  new Tool.Refused({ message });

/** In few words: each one takes room that a small model needs to think. */
const inputOf = ({ params }: RenderPlugin) => ({
  type: "object",
  properties: Object.fromEntries(
    Object.entries(params).map(
      ([name, { label, group, min, max, ...spec }]) => [
        name,
        {
          // A switch, or a number of turns, has nothing in between.
          type: spec.step === 1 ? "integer" : "number",
          ...{ minimum: min, maximum: max },
          description: [
            ...(group === undefined ? [] : [`${group}:`]),
            label,
            ...(spec.default === 0 ? [] : [`normally ${spec.default}`]),
          ].join(" "),
        },
      ],
    ),
  ),
  minProperties: 1,
  additionalProperties: false,
});

export const askTool = Effect.fnUntraced(function* (
  module: RenderPlugin,
  registry: AtomRegistry,
) {
  const store = yield* Effect.context<EditsStore>();
  const { id, answer } = moduleTool(module);
  const run = Effect.fnUntraced(
    function* (input: unknown) {
      const { photo, base } = registry.get(workAtom);
      const settings = yield* Schema.decodeUnknownEffect(Sliders)(input);
      const { value } = yield* answer({ photo, base, settings }, registry, "");
      const { version } = yield* Schema.decodeUnknownEffect(Edited)(value);
      registry.update(workAtom, (now) => ({ ...now, base: version.id }));
      return "Done.";
    },
    Effect.tapError(() =>
      Effect.sync(() => {
        if (versionShown(registry) === registry.get(workAtom).base) return;
        registry.update(workAtom, (now): Work => ({ ...now, who: "person" }));
      }),
    ),
    Effect.mapError(refused),
    Effect.provide(store),
  );
  return {
    ...{ name: id, run, inputSchema: inputOf(module) },
    description: `Sets ${module.label}. ${module.hint ?? ""}`.trim(),
  } satisfies Tool.Tool;
});
