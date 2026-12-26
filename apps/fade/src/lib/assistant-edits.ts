import type { ToolInput, ToolName, tools } from "@shikanime-studio/fade-mcp";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Answered, CannotDo } from "./assistant-photos";
import type { DraftCommand } from "./edit-commands";
import type { Graph } from "./edit-graph";
import type { Author, PhotoEdits } from "./edits";
import type { EditsStore } from "./edits-store";
import type { FileItem } from "./fs";
import { Effect, Equal, Result, Schema } from "effect";
import { askToExportAtom } from "./assistant-export-atoms";
import { cannot, editsOf, fileOf, isEdited, photoOf } from "./assistant-photos";
import { changeEdits } from "./change-edits";
import { defaultPasteOptions, pasteInto } from "./copied";
import { DraftCommandSchema, run, runAll } from "./edit-commands";
import {
  createEdits,
  currentFork,
  history,
  replaceDraft,
  systemStamp,
} from "./edits";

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

/** One at a time, so that an error says which command it is of. */
const readCommands = (commands: readonly unknown[]) =>
  Effect.forEach(commands, (command, index) =>
    Schema.decodeUnknownEffect(DraftCommandSchema)(command, {
      onExcessProperty: "error",
    }).pipe(
      Effect.mapError(({ message }) =>
        cannot(`Command ${index + 1} is not valid: ${message}`),
      ),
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
    { author, ...(label !== undefined && { label }) },
    systemStamp,
  ).pipe(
    Result.mapError(({ index, refusal }) =>
      cannot(`Command ${index + 1} was refused: ${refusal.message}.`),
    ),
  );

/** What a photo would be made of after these commands, saving nothing. */
export const tryCommands = Effect.fnUntraced(function* (
  stack: Graph,
  commands: readonly unknown[],
) {
  const read = yield* readCommands(commands);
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
    return "This photo has edits. Look at them with get_photo, and give the id of the newest version as base.";
  }
  return base === currentFork(edits).head
    ? null
    : "The photo was edited since that version. Look at it again with get_photo.";
}

const change = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  update: (edits: PhotoEdits) => Result.Result<PhotoEdits, CannotDo>,
) {
  const file = yield* fileOf(item);
  return yield* changeEdits(file, update, registry).pipe(
    Effect.catchTag("KeyValueStoreError", (error) =>
      Effect.andThen(
        Effect.logError("Could not save the edits of the assistant:", error),
        Effect.fail(cannot("The edits could not be saved.")),
      ),
    ),
  );
});

/** What to go on from: the newest version, and the fork it is on. */
const stateOf = (photo: string, edits: PhotoEdits) => {
  const [newest] = history(edits);
  const { id, name } = currentFork(edits);
  return {
    photo,
    version: newest && { id: newest.id, label: newest.label },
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
    const read = yield* readCommands(commands);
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

  restore_version: Effect.fnUntraced(function* (
    { photo, version },
    registry,
    by,
  ) {
    const { item } = yield* photoOf(registry, photo);
    const edits = yield* change(registry, item, (before) => {
      const wanted = before.versions.find(({ id }) => id === version);
      if (!wanted) {
        return Result.fail(
          cannot(
            `This photo has no version ${version}. Use an id from get_photo.`,
          ),
        );
      }
      const label = `Restore "${wanted.label}"`;
      return Result.succeed(
        Equal.equals(wanted.stack, before.draft)
          ? before
          : replaceDraft(
              before,
              wanted.stack,
              label,
              systemStamp,
              authorOf(by),
            ),
      );
    });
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
    if (registry.get(askToExportAtom)) {
      return yield* cannot(
        "The user has not answered an earlier export yet. Wait for them.",
      );
    }
    registry.set(askToExportAtom, {
      by: authorOf(by).name,
      items,
      options: {
        type: `image/${format}`,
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
