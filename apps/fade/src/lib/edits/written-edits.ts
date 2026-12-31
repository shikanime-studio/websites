import type { PhotoEdits } from "./edits";
import { Result, Schema } from "effect";
import { formatOf, KnownFormats, open, PhotoEditsSchema } from "./edits";

/** The edits of a photo as they are written in a file. */

/** A newer Fade wrote these edits. Writing over them would lose some. */
export class EditsTooNew extends Schema.TaggedError<EditsTooNew>()(
  "EditsTooNew",
  { format: Schema.Finite },
) {}

/** These are no edits, although the file says so. */
export class EditsUnreadable extends Schema.TaggedError<EditsUnreadable>()(
  "EditsUnreadable",
  {},
) {}

const Marked = Schema.Struct({ format: Schema.Finite });
const Written = Schema.Struct({
  format: Schema.Finite,
  edits: PhotoEditsSchema,
});
const encode = Schema.encodeSync(Written);
const decodeMark = Schema.decodeUnknownResult(Marked);
const decode = Schema.decodeUnknownResult(Written);

/** Which version one device looks at is its own business: the newest is sent. */
export const newestOf = (edits: PhotoEdits): PhotoEdits =>
  edits.shown === undefined ? edits : open(edits, edits.fork);

export const toWritten = (edits: PhotoEdits): unknown =>
  encode({ format: formatOf(edits), edits: newestOf(edits) });

const unreadable = () => new EditsUnreadable();

export const fromWritten = (
  written: unknown,
): Result.Result<PhotoEdits, EditsTooNew | EditsUnreadable> =>
  Result.gen(function* () {
    const { format } = yield* Result.mapError(decodeMark(written), unreadable);
    if (!KnownFormats.has(format)) {
      return yield* Result.fail(new EditsTooNew({ format }));
    }
    const { edits } = yield* Result.mapError(decode(written), unreadable);
    return edits;
  });

const decodeJson = Schema.decodeUnknownResult(
  Schema.fromJsonString(Schema.Unknown),
);

/** What a text in JSON says, if it is one. */
export const parseJson = (text: string) =>
  Result.mapError(decodeJson(text), unreadable);

export const writeEdits = (edits: PhotoEdits): string =>
  JSON.stringify(toWritten(edits));

export const readEdits = (text: string) =>
  Result.flatMap(parseJson(text), fromWritten);
