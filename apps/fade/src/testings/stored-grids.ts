import type { Part } from "@shikanime-studio/design/tiles/grid";
import type { StoredPart } from "../lib/workspace/stored-grid";
import { grids } from "@shikanime-studio/design/testings/grids";
import { previewPart } from "@shikanime-studio/design/tiles/grid";
import { Equal } from "effect";
import * as fc from "fast-check";

const asBefore = (part: Part): StoredPart => {
  if (Equal.equals(part, previewPart)) return { _tag: "photo" };
  return part._tag === "line"
    ? { ...part, parts: part.parts.map(asBefore) }
    : part;
};

/** Grids as Fade stores them, or as it did before the photo was a panel. */
export const storedGrids: fc.Arbitrary<StoredPart> = fc.oneof(
  grids,
  grids.map(asBefore),
);
