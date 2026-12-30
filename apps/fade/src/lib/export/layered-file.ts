import type { NamedSteps } from "@shikanime-studio/images/worker";
import type { Graph } from "../edits/edit-graph";
import type { Stamp } from "../edits/edits";
import { readSteps, StepsDamaged } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import { placesIn } from "../edits/edit-graph";
import {
  createEdits,
  formatOf,
  KnownFormats,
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

/** A newer Fade wrote these steps, and this one would lose some of them. */
export class StepsTooNew extends Schema.TaggedError<StepsTooNew>()(
  "StepsTooNew",
  { format: Schema.Finite },
) {}

/** What a version is called that has the steps of such a file. */
export const FromFileLabel = "Steps from a file";

export interface FoundSteps {
  /** The name of the photo that they were made for. */
  readonly photo: string;
  readonly graph: Graph;
}

const Marked = Schema.fromJsonString(Schema.Struct({ format: Schema.Finite }));

/** Far more than anyone has, and few enough to draw. */
const MostPlaces = 1000;

const refused = (reason: string) => new StepsDamaged({ reason });

/** Any error counts: steps in steps without an end also stop the decoder. */
const decoding = <A>(decode: () => A) =>
  Effect.try({ try: decode, catch: (cause) => refused(String(cause)) });

/**
 * The steps in a TIFF that Fade wrote, or says so. The file is from outside,
 * so all of it is checked before any of it is used.
 */
export const openSteps = Effect.fnUntraced(function* (file: Blob) {
  const json = yield* readSteps(file);
  const { format } = yield* decoding(() =>
    Schema.decodeUnknownSync(Marked)(json),
  );
  if (!KnownFormats.has(format)) return yield* new StepsTooNew({ format });
  const { photo, edits } = yield* decoding(() =>
    Schema.decodeUnknownSync(LayeredSchema)(json),
  );
  const places = placesIn(edits.draft);
  if (places.length > MostPlaces) return yield* refused("It has no end");
  // An edit of one would change the other too.
  if (new Set(places).size < places.length) {
    return yield* refused("Two steps have the same id");
  }
  const found: FoundSteps = { photo, graph: edits.draft };
  return found;
});
