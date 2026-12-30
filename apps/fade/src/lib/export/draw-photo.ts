import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { FileItem } from "../photos/fs";
import { Effect, Option } from "effect";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { drawnGraph } from "../edits/edit-graph";
import { globalLayer } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";
import { EditsStore } from "../edits/edits-store";
import { editsKeyOf } from "../photos/fs";
import { openPhotoAtom } from "../photos/photo-atoms";

/** The edits of a photo, whether it is on screen or not; `null` without any. */
export const editsOfPhoto = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
) {
  const active = registry.get(activeEditsAtom);
  if (active?.key === key) return active.edits;
  const { load } = yield* EditsStore;
  return Option.getOrNull(yield* load(key));
});

/** The steps that a photo has now, whether it is on screen or not. */
export const graphOfPhoto = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
): Effect.fn.Return<
  Graph,
  Effect.Error<ReturnType<typeof editsKeyOf> | ReturnType<typeof editsOfPhoto>>,
  EditsStore
> {
  const edits = yield* editsOfPhoto(registry, yield* editsKeyOf(item));
  return edits?.draft ?? [globalLayer];
});

/** A photo with these steps as a file, whether it is on screen or not. */
export const drawPhoto = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  graph: Graph,
  options: ExportOptions,
) {
  const opened = openPhotoAtom(item);
  // It leaves the graphics card with the last who holds it.
  yield* mount(registry, opened);
  const { photo } = yield* getResult(registry, opened);
  return yield* photo.export(drawnGraph(graph), options);
}, Effect.scoped);
