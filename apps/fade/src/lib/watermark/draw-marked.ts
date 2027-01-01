import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { settledDetails } from "../details/details-atoms";
import { drawPhoto } from "../export/draw-photo";
import { watermarkAtom } from "./watermark-atoms";

/**
 * A photo as it leaves Fade, with what Info says of it and the watermark that
 * was chosen. When its
 * logo is gone, or was never chosen, it fails: nobody would see that it is not
 * there.
 */
export const drawMarked = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  graph: Graph,
  options: ExportOptions,
) {
  const watermark = yield* getResult(registry, watermarkAtom, {
    suspendOnWaiting: true,
  });
  const details = yield* settledDetails(registry, item);
  return yield* drawPhoto(registry, item, graph, {
    ...{ ...options, details, watermark },
  });
});
