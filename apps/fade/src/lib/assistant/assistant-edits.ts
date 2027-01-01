import type { Answered, CannotDo } from "@shikanime-studio/mcp/answers";
import type { ToolInput, ToolName, tools } from "@shikanime-studio/mcp/fade";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { DraftCommand } from "../edits/edit-commands";
import type { Graph } from "../edits/edit-graph";
import type { Author, PhotoEdits } from "../edits/edits";
import type { EditsStore } from "../edits/edits-store";
import type { FileItem } from "../photos/fs";
import { crop } from "@shikanime-studio/images";
import { cannot } from "@shikanime-studio/mcp/answers";
import { Effect, Result, Schema } from "effect";
import { changeEdits } from "../edits/change-edits";
import { defaultPasteOptions, pasteInto } from "../edits/copied";
import { DraftCommandSchema, run, runAll } from "../edits/edit-commands";
import {
  createEdits,
  currentFork,
  isSaved,
  shownVersion,
  systemStamp,
} from "../edits/edits";
import { onItsStep } from "../edits/transactions";
import { exporterOf } from "../export/exporters";
import { exportersAtom, pluginIdsAtom } from "../plugins/plugin-atoms";
import { findPlugin } from "../plugins/plugins";
import { askToExportAtom } from "./assistant-export-atoms";
import { editsOf, isEdited, keyOf, photoOf } from "./assistant-photos";

/**
 * What an assistant can change. Each call adds one version to a photo, with the
 * name of the assistant, so the user can always go back to before it.
 */

type EditingTool = {
  [Name in ToolName]: (typeof tools)[Name]["edits"] extends true ? Name : never;
}[ToolName];

type EditingAnswers = {
  readonly [Name in EditingTool]: (
    input: ToolInput<Name>,
    registry: AtomRegistry,
    by: string,
  ) => Effect.Effect<Answered, CannotDo, EditsStore>;
};

/** The name is what a program says of itself, and may be anything. */
const authorOf = (by: string): Author => ({
  kind: "assistant",
  name: by.trim().slice(0, 40) || "Assistant",
});

function modulesIn(command: DraftCommand): readonly string[] {
  switch (command._tag) {
    case "adjust":
    case "namePoint":
      return [command.module];
    case "crop":
      return [crop.id];
    case "applyModules":
      return Object.keys(command.modules);
    case "applyPreset":
      return [command, ...(command.people ?? [])].flatMap(({ modules }) =>
        Object.keys(modules),
      );
    default:
      return [];
  }
}

/** One that the user switched off would change nothing that shows. */
function switchedOff(command: DraftCommand, on: readonly string[]) {
  const off = modulesIn(command).find(
    (id) => findPlugin(id) && !on.includes(id),
  );
  return off && findPlugin(off)!.label;
}

/** One at a time, so that an error says which command it is of. */
const readCommands = (registry: AtomRegistry, commands: readonly unknown[]) =>
  Effect.forEach(commands, (command, index) =>
    Schema.decodeUnknownEffect(DraftCommandSchema)(command, {
      onExcessProperty: "error",
    }).pipe(
      Effect.mapError(({ message }) =>
        cannot(`Command ${index + 1} is not valid: ${message}`),
      ),
      Effect.tap((read) => {
        const label = switchedOff(read, registry.get(pluginIdsAtom));
        return label === undefined
          ? Effect.void
          : Effect.fail(
              cannot(
                `Command ${index + 1} was refused: ${label} is switched off. The user can switch it on in Fade, in Settings under Plugins.`,
              ),
            );
      }),
    ),
  );

const runCommands = (
  edits: PhotoEdits,
  commands: readonly DraftCommand[],
  label: string | undefined,
  author: Author,
) =>
  runAll(
    edits,
    commands,
    {
      author,
      ...(label !== undefined && { label }),
      onSteps: onItsStep,
    },
    systemStamp,
  ).pipe(
    Result.mapError(({ index, refusal }) =>
      cannot(`Command ${index + 1} was refused: ${refusal.message}.`),
    ),
  );

/** What a photo would be made of after these commands, saving nothing. */
export const tryCommands = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  stack: Graph,
  commands: readonly unknown[],
) {
  const read = yield* readCommands(registry, commands);
  const edits = { ...createEdits(systemStamp), draft: stack };
  const tried = runCommands(edits, read, undefined, authorOf(""));
  return (yield* Effect.fromResult(tried)).draft;
});

/** Why an edit would go over one that the assistant has not seen, if it would. */
export function staleness(
  edits: PhotoEdits,
  base: string | undefined,
): string | null {
  if (!isEdited(edits)) return null;
  if (base === undefined) {
    return "This photo has edits. Look at them with get_photo, and give the id of the version that is shown as base.";
  }
  return base === shownVersion(edits).id && isSaved(edits)
    ? null
    : "The photo was edited since that version. Look at it again with get_photo.";
}

const change = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  update: (edits: PhotoEdits) => Result.Result<PhotoEdits, CannotDo>,
) {
  const key = yield* keyOf(item);
  return yield* changeEdits(key, update, registry).pipe(
    Effect.catchTag("KeyValueStoreError", (error) =>
      Effect.andThen(
        Effect.logError("Could not save the edits of the assistant:", error),
        Effect.fail(cannot("The edits could not be saved.")),
      ),
    ),
  );
});

/** What to go on from: the version that is shown, and the fork it is on. */
const stateOf = (photo: string, edits: PhotoEdits) => {
  const { id: version, label } = shownVersion(edits);
  const { id, name } = currentFork(edits);
  return {
    photo,
    version: { id: version, label },
    fork: { id, name },
  };
};

export const editingAnswers: EditingAnswers = {
  edit_photo: Effect.fnUntraced(function* (
    { photo, base, label, commands },
    registry,
    by,
  ) {
    const { item } = yield* photoOf(registry, photo);
    const read = yield* readCommands(registry, commands);
    const edits = yield* change(registry, item, (before) => {
      const stale = staleness(before, base);
      return stale === null
        ? runCommands(before, read, label, authorOf(by))
        : Result.fail(cannot(stale));
    });
    return { value: stateOf(photo, edits) };
  }),

  copy_edits: Effect.fnUntraced(function* (
    { from, to, ...options },
    registry,
    by,
  ) {
    const source = yield* photoOf(registry, from);
    const edits = yield* editsOf(registry, source.item);
    if (!edits) return yield* cannot(`${from} has no edits to copy.`);
    const photos = yield* Effect.forEach(new Set(to), (photo) =>
      photoOf(registry, photo).pipe(
        Effect.flatMap(({ item }) =>
          change(registry, item, (before) =>
            Result.succeed(
              pasteInto(
                before,
                edits.draft,
                { ...defaultPasteOptions, ...options },
                systemStamp,
                authorOf(by),
              ),
            ),
          ),
        ),
        Effect.map((after) => stateOf(photo, after)),
        // One that cannot be read does not keep the others from having it.
        Effect.catch(({ message }) =>
          Effect.succeed({ photo, problem: message }),
        ),
      ),
    );
    return { value: { photos } };
  }),

  restore_version: Effect.fnUntraced(function* ({ photo, version }, registry) {
    const { item } = yield* photoOf(registry, photo);
    const edits = yield* change(registry, item, (before) =>
      run(before, { _tag: "showVersion", version }, systemStamp).pipe(
        Result.mapError(() =>
          cannot(
            `This photo has no version ${version}. Use an id from get_photo.`,
          ),
        ),
      ),
    );
    return { value: stateOf(photo, edits) };
  }),

  fork_photo: Effect.fnUntraced(function* ({ photo, version, fork }, registry) {
    const { item } = yield* photoOf(registry, photo);
    if ((version === undefined) === (fork === undefined)) {
      return yield* cannot("Give either a version or a fork.");
    }
    const edits = yield* change(registry, item, (before) =>
      run(
        before,
        version === undefined
          ? { _tag: "switchFork", fork: fork! }
          : { _tag: "fork", version },
        systemStamp,
      ).pipe(Result.mapError(({ message }) => cannot(`${message}.`))),
    );
    return { value: stateOf(photo, edits) };
  }),

  export_photos: Effect.fnUntraced(function* (
    { photos, format = "jpeg", longEdge },
    registry,
    by,
  ) {
    const items = yield* Effect.forEach(new Set(photos), (photo) =>
      Effect.map(photoOf(registry, photo), ({ item }) => item),
    );
    const type = `image/${format}` as const;
    if (!registry.get(exportersAtom).some(({ id }) => id === type)) {
      return yield* cannot(
        `The user switched ${exporterOf(type).name} off. Ask for another format.`,
      );
    }
    if (registry.get(askToExportAtom)) {
      return yield* cannot(
        "The user has not answered an earlier export yet. Wait for them.",
      );
    }
    registry.set(askToExportAtom, {
      by: authorOf(by).name,
      items,
      options: {
        type,
        quality: 0.92,
        ...(longEdge !== undefined && { longEdge }),
      },
    });
    return {
      value: {
        asked: items.length,
        note: "Fade now asks the user. You are not told what they choose.",
      },
    };
  }),
};
