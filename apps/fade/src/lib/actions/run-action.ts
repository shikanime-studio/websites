import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { FileItem } from "../photos/fs";
import type { Move, Settings } from "./action-settings";
import type { OwnAction } from "./own-actions";
import { runAction } from "@shikanime-studio/effects";
import { Effect, Record } from "effect";
import { editsRuntime } from "../edits/edit-session";
import { createEdits, systemStamp } from "../edits/edits";
import { replay } from "../edits/together";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { commandsFor, movesFor, settingsOf } from "./action-settings";

/** Starting an action on photos that someone chose: first asked, then done. */

interface Start {
  readonly action: OwnAction;
  /** In the order in which they are shown. */
  readonly files: readonly FileItem[];
}

/** What an action asks for one photo, before anything is changed. */
export interface Planned {
  readonly item: FileItem;
  readonly key: string;
  readonly asked: Settings;
  /** None where the photo stays as it is. */
  readonly moves: readonly Move[];
  readonly before: Graph;
  readonly after: Graph;
}

const readPhoto = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  return { item, key, edits: edits ?? createEdits(systemStamp) };
});

/** Asks an action what it would change. */
export const planAction = Effect.fnUntraced(function* (
  { action, files }: Start,
  registry: AtomRegistry,
) {
  // The last moves of a slider may still be on their way.
  yield* settleEdits(registry);
  const plugins = registry.get(pluginsAtom);
  const photos = yield* Effect.forEach(files.filter(isPhoto), (item) =>
    readPhoto(registry, item),
  );
  const changes = yield* runAction(action.source, {
    photos: photos.map(({ edits }) => ({
      settings: settingsOf(edits.draft, plugins),
    })),
    sliders: Record.map(
      action.declaration.sliders ?? {},
      (slider) => slider.default,
    ),
  });
  return photos.map(({ item, key, edits }, at): Planned => {
    const asked = changes[at] ?? {};
    const moves = movesFor(asked, edits.draft, plugins);
    const { draft: after } = replay(edits, commandsFor(moves), systemStamp);
    return { item, key, asked, moves, before: edits.draft, after };
  });
});

/**
 * Changes the photos as one thing to undo. One that cannot be saved does not
 * keep the others from it. Answers with how many.
 */
export const carryOut = (
  planned: readonly Planned[],
  registry: AtomRegistry,
) => {
  const plugins = registry.get(pluginsAtom);
  const asked = new Map(planned.map((photo) => [photo.key, photo.asked]));
  return changeAll(
    planned.map(({ item }) => item),
    (edits, key) => {
      const moves = movesFor(asked.get(key) ?? {}, edits.draft, plugins);
      return replay(edits, commandsFor(moves), systemStamp);
    },
    registry,
  );
};

export const planActionAtom = editsRuntime.fn((start: Start, get) =>
  planAction(start, get.registry),
);

export const carryOutAtom = editsRuntime.fn(
  (planned: readonly Planned[], get) => carryOut(planned, get.registry),
);
