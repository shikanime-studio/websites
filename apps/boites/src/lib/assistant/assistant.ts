import type { AnswersOf } from "@shikanime-studio/mcp/answers";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Reactivity } from "effect/reactivity/Reactivity";
import type { Shown } from "../files/folder";
import {
  failedIn,
  readNow,
} from "@shikanime-studio/foundation/assistant/reading";
import { answering, cannot } from "@shikanime-studio/mcp/answers";
import { tools } from "@shikanime-studio/mcp/boites";
import { Effect } from "effect";
import { invalidate } from "effect/reactivity/Reactivity";
import { SITE } from "../config";
import { folderAddress, isOnlyHere, wayOf } from "../files/addresses";
import {
  folderAtom,
  makeFolderIn,
  mineAtom,
  moveIn,
  Written,
} from "../files/files-atoms";

/**
 * What Boites answers an assistant, as the user who is signed in. A path is the
 * ids on the way to something, with `/` between, as in the address of a folder.
 */

const failed = failedIn(
  "Boites",
  new Map([
    ["BadName", "That can't be a name. Try one without a slash."],
    ["Denied", "The user is not signed in, or has no room in Boites."],
    ["InsideItself", "A folder can't go into itself."],
    ["NameTaken", "Something in that folder has this name already."],
    ["NotFound", "It is not there any more. List the folder again."],
    ["Unavailable", "Boites did not answer. Try again later."],
  ]),
);

const pathOf = (way: readonly string[]) => way.join("/");

const outlineOf = (way: readonly string[], entry: Shown) => ({
  path: pathOf([...way, entry.id]),
  name: entry.name,
  kind: entry.kind,
  ...(entry.kind === "file" ? { bytes: entry.size } : {}),
  isOnlyOnThisDevice: isOnlyHere(entry),
});

const readWay = (registry: AtomRegistry, way: readonly string[]) =>
  readNow(registry, folderAtom(pathOf(way))).pipe(Effect.mapError(failed));

/** Something by its path, in the folder that has it. */
const itemAt = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  path: string,
) {
  const way = wayOf(path);
  const id = way.pop();
  const { entries } = yield* readWay(registry, way);
  const entry = entries.find((one) => one.id === id || one.there === id);
  if (!entry) {
    return yield* cannot(
      `There is nothing at ${path}. Use a path from list_folder.`,
    );
  }
  return { entry, way };
});

export const answersFor = (
  registry: AtomRegistry,
): AnswersOf<typeof tools, Reactivity> => ({
  list_folder: Effect.fnUntraced(function* ({ folder = "" }) {
    const way = wayOf(folder);
    const { entries, path } = yield* readWay(registry, way);
    return {
      value: {
        names: path.map(({ name }) => name),
        page: `${SITE}${folderAddress(way)}`,
        entries: entries.map((entry) => outlineOf(way, entry)),
      },
    };
  }),

  make_folder: Effect.fnUntraced(function* ({ folder = "", name }) {
    const way = wayOf(folder);
    // It says so when the folder is gone, before anything is made.
    yield* readWay(registry, way);
    const files = yield* readNow(registry, mineAtom).pipe(
      Effect.mapError(failed),
    );
    const made = yield* makeFolderIn(files, {
      folder: way.at(-1),
      name: name.trim(),
    }).pipe(Effect.mapError(failed));
    yield* invalidate(Written);
    return { value: outlineOf(way, made) };
  }),

  move_item: Effect.fnUntraced(function* ({ item, folder, name }) {
    const { entry, way } = yield* itemAt(registry, item);
    if (isOnlyHere(entry)) {
      return yield* cannot("It is still being sent. Try again in a moment.");
    }
    const to = folder === undefined ? way : wayOf(folder);
    yield* readWay(registry, to);
    const files = yield* readNow(registry, mineAtom).pipe(
      Effect.mapError(failed),
    );
    const moved = yield* moveIn(files, {
      id: entry.id,
      folder: to.at(-1),
      name: name?.trim() ?? entry.name,
    }).pipe(Effect.mapError(failed));
    yield* invalidate(Written);
    return { value: outlineOf(to, moved) };
  }),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering<typeof tools, Reactivity>("Boites", tools, answersFor(registry));
