import type {
  ExportOptions,
  SaidDetails,
  Watermark,
} from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { FileItem } from "../photos/fs";
import { Effect, Option } from "effect";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { drawnGraph } from "../edits/edit-graph";
import { activeEditsAtom } from "../edits/edits-atoms";
import { EditsStore } from "../edits/edits-store";
import { openPhotoAtom } from "../photos/photo-atoms";
import { namedSteps } from "./layered-file";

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

interface More {
  /** A packet of XMP to put in a TIFF. */
  readonly packet?: Uint8Array;
  /** What someone says of the photo, for what leaves Fade. */
  readonly details?: SaidDetails;
  /** Only for what leaves Fade: see `drawMarked`. */
  readonly watermark?: Watermark | undefined;
}

/** A photo with these steps as a file, whether it is on screen or not. */
export const drawPhoto = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  graph: Graph,
  { packet, details, watermark, ...options }: ExportOptions & More,
) {
  const opened = openPhotoAtom(item);
  // It leaves the graphics card with the last who holds it.
  yield* mount(registry, opened);
  const { photo } = yield* getResult(registry, opened);
  const named = options.layers === "steps" ? namedSteps(graph) : undefined;
  return yield* photo.export(drawnGraph(graph), {
    ...options,
    ...{ named, packet, details, watermark },
  });
}, Effect.scoped);
