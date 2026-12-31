import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { drawPhoto } from "../export/draw-photo";
import { watermarkAtom } from "./watermark-atoms";

/**
 * A photo as it leaves Fade, with the watermark that was chosen. Without a logo
 * that is gone it fails, as nobody would see that it is not there.
 */
export const drawMarked = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  graph: Graph,
  options: ExportOptions,
) {
  const watermark = yield* getResult(registry, watermarkAtom);
  return yield* drawPhoto(registry, item, graph, { ...options, watermark });
});
