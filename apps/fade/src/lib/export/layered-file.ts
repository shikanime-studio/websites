import type { NamedSteps } from "@shikanime-studio/images/worker";
import type { Graph } from "../edits/edit-graph";
import type { Stamp } from "../edits/edits";
import { Schema } from "effect";
import {
  createEdits,
  formatOf,
  PhotoEditsSchema,
  replaceDraft,
  systemStamp,
} from "../edits/edits";

/**
 * What a TIFF with layers says of the steps it was made with. Other programs
 * read the names of the layers. The steps themselves are for Fade, as in the
 * files of edits that a drive has, with the photo that they are for.
 */
export const LayeredSchema = Schema.fromJsonString(
  Schema.Struct({
    format: Schema.Finite,
    photo: Schema.String,
    edits: PhotoEditsSchema,
  }),
);

/** As steps are, it is saved with an English name. */
const Original = "Original";

/** Only these steps: no other version, note or fork leaves with the file. */
export function namedSteps(
  photo: string,
  graph: Graph,
  stamp: Stamp = systemStamp,
): NamedSteps {
  const edits = replaceDraft(createEdits(stamp), graph, "Exported", stamp);
  return {
    original: Original,
    // Those that are drawn, and not what is hidden.
    names: graph.filter(({ visible }) => visible).map(({ name }) => name),
    steps: Schema.encodeSync(LayeredSchema)({
      ...{ format: formatOf(edits), photo, edits },
    }),
  };
}
