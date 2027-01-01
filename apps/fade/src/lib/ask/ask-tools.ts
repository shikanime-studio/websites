import type { RenderPlugin } from "@shikanime-studio/images";
import type { Answered } from "@shikanime-studio/mcp/answers";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Ability } from "../assistant/assistant-tools";
import type { EditsStore } from "../edits/edits-store";
import type { Input } from "./ask-work";
import type { MakerId } from "./makers";
import { Tool } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { idOf } from "../assistant/assistant-photos";
import { moduleOfTool, moduleTool } from "../assistant/module-tools";
import { selectedItemAtom } from "../photos/gallery-atoms";
import {
  isOvertaken,
  OnScreen,
  photosIn,
  versionsOf,
  withoutName,
  withPhotos,
  workAtom,
  worked,
} from "./ask-work";
import { askToLook, mayLook } from "./looking";

/**
 * What the assistant of the page can do: the same as one outside of Fade, by the
 * same answers. Which version an edit goes on from is known here, so the model
 * doesn't have to say it.
 */

export interface Asker {
  readonly registry: AtomRegistry;
  /** Where the model runs, or null when that is this device. */
  readonly provider: MakerId | null;
}

/** What tells of the photos, and not only of their sliders. */
const Looks: ReadonlySet<string> = new Set([
  ...["list_photos", "get_photo", "view_photo"],
]);

const readInput = Schema.decodeUnknownEffect(
  Schema.Record(Schema.String, Schema.Unknown),
);

const refuse = (message: string) => Effect.fail(new Tool.Refused({ message }));

/** Whether the model may learn more than what "on-screen" is. */
const isOpen = ({ registry, provider }: Asker) =>
  provider === null || mayLook(registry, provider);

/** Nothing of the photos goes to a provider before the person allowed it. */
const allowed = Effect.fnUntraced(function* (
  { id, ofModule }: Ability,
  input: Input,
  asker: Asker,
) {
  const { registry, provider } = asker;
  if (provider === null || isOpen(asker)) return;
  if (ofModule && !ofModule.looks) return;
  if (!ofModule && !Looks.has(id)) {
    if (photosIn(input).every((photo) => photo === OnScreen)) return;
    return yield* refuse(
      `Only "${OnScreen}" is known here. Use list_photos first, which asks the person.`,
    );
  }
  const { look } = registry.get(workAtom);
  if (look !== "no" && (yield* askToLook(registry, provider)) === "yes") return;
  registry.update(workAtom, (work) => ({ ...work, look: "no" as const }));
  return yield* refuse(
    "The person doesn't want you to see the photos now. Go on without that.",
  );
});

/** What goes on from a version, and is refused when that is not the last. */
const hasBase = (id: string) =>
  id === "edit_photo" || moduleOfTool(id) !== undefined;

const withBase = (
  id: string,
  input: Input,
  known: ReadonlyMap<string, string>,
) => {
  const [photo = ""] = photosIn(input);
  const base = known.get(photo);
  return hasBase(id) && base !== undefined ? { ...input, base } : input;
};

const toldAs = (
  id: string,
  { value, image }: Answered,
): string | Tool.Shown => {
  // It knows what it asked for, and the rest would only take room.
  if (hasBase(id)) return "Done.";
  const text = JSON.stringify(value);
  return image ? { text, pictures: [image] } : text;
};

/** Without the name of the photo, as long as the model may not know it. */
const hidden = (said: string | Tool.Shown, asker: Asker) => {
  const { photo } = asker.registry.get(workAtom);
  return isOpen(asker) || typeof said !== "string"
    ? said
    : withoutName(said, photo);
};

/** Notes what the model now knows, and what it has changed. */
const noteDone = (
  id: string,
  photos: readonly string[],
  asker: Asker,
  before: Effect.Success<ReturnType<typeof versionsOf>>,
) =>
  Effect.map(versionsOf(asker.registry, photos), (after) =>
    asker.registry.update(workAtom, (work) => ({
      ...worked(work, before, after),
      ...(id === "show_photo" && { photo: photos[0] ?? work.photo }),
    })),
  );

/** A tool of a module works on what is on screen, whatever the ask is about. */
const onScreen = Effect.fnUntraced(function* (registry: AtomRegistry) {
  const { photo } = registry.get(workAtom);
  const item = registry.get(selectedItemAtom);
  if (item && idOf(item) === photo) return [photo];
  return yield* refuse(
    "This only works on the photo on screen, which is another one now.",
  );
});

/** What it is given, with the photos that it is about. */
const readFor = Effect.fnUntraced(function* (
  { id, ofModule }: Ability,
  input: Input,
  registry: AtomRegistry,
) {
  if (ofModule) return { given: input, photos: yield* onScreen(registry) };
  const { photo: shown, known } = registry.get(workAtom);
  const named = withPhotos(input, (photo) =>
    photo === OnScreen ? shown : photo,
  );
  return { given: withBase(id, named, known), photos: photosIn(named) };
});

/** Does what the model asks of one of Fade's own tools. */
const use = (ability: Ability, asker: Asker) =>
  Effect.fnUntraced(
    function* (given: unknown) {
      const { id, answer } = ability;
      const { registry } = asker;
      const input = yield* readInput(given);
      yield* allowed(ability, input, asker);
      const { given: read, photos } = yield* readFor(ability, input, registry);
      const before = yield* versionsOf(registry, photos);
      const answered = yield* answer(read, registry, "").pipe(
        Effect.tapError(() =>
          Effect.sync(() => {
            if (!hasBase(id)) return;
            if (!isOvertaken(registry.get(workAtom), before)) return;
            registry.update(workAtom, (work) => ({
              ...work,
              who: "person" as const,
            }));
          }),
        ),
      );
      yield* noteDone(id, photos, asker, before);
      return hidden(toldAs(id, answered), asker);
    },
    Effect.mapError(
      ({ message }) =>
        new Tool.Refused({ message: String(hidden(message, asker)) }),
    ),
  );

/** In few words: each one takes room that a small model needs to think. */
const slidersOf = ({ params }: RenderPlugin) =>
  Object.fromEntries(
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
  );

const Other = {
  type: "string",
  description: `An id of list_photos. "${OnScreen}" when left out`,
};

/** A model on the device only knows the photo on screen, and sliders. */
const inputOf = (module: RenderPlugin, { provider }: Asker) => ({
  type: "object",
  properties: {
    ...slidersOf(module),
    ...(provider !== null && { photo: Other }),
  },
  minProperties: 1,
  additionalProperties: false,
});

/** The sliders of a module, by their names and nothing else. */
export const sliderTool = Effect.fnUntraced(function* (
  module: RenderPlugin,
  asker: Asker,
) {
  const store = yield* Effect.context<EditsStore>();
  const ability = moduleTool(module);
  const run = use(ability, asker);
  return {
    ...{ name: ability.id, inputSchema: inputOf(module, asker) },
    description: `Sets ${module.label}. ${module.hint ?? ""}`.trim(),
    run: (given) =>
      Effect.mapError(
        readInput(given),
        ({ message }) => new Tool.Refused({ message }),
      ).pipe(
        Effect.flatMap(({ photo = OnScreen, ...settings }) =>
          run({ photo, settings }),
        ),
        Effect.provide(store),
      ),
  } satisfies Tool.Tool;
});

/** One of the tools that Fade has for any assistant. */
export const ownTool = Effect.fnUntraced(function* (
  ability: Ability,
  told: Omit<Tool.Description, "name">,
  asker: Asker,
) {
  const store = yield* Effect.context<EditsStore>();
  const run = use(ability, asker);
  return {
    ...{ ...told, name: ability.id },
    run: (given) => Effect.provide(run(given), store),
  } satisfies Tool.Tool;
});
