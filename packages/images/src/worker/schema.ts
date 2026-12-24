import { Schema } from "effect";

const id = Schema.Number;

const photo = Schema.Struct({
  file: Schema.instanceOf(File),
  mimeType: Schema.Union([Schema.String, Schema.Undefined]),
});

const isFileHandle = (value: unknown): value is FileSystemFileHandle =>
  typeof value === "object" &&
  value !== null &&
  "createWritable" in value &&
  "getFile" in value;

/**
 * postMessage payloads are untrusted: another frame can post anything. Decode
 * once at the boundary, so the handler only ever sees a well-formed request.
 */
export const ImageWorkerRequestSchema = Schema.Union([
  Schema.Struct({ id, kind: Schema.Literal("exif"), input: photo }),
  Schema.Struct({ id, kind: Schema.Literal("preview"), input: photo }),
  Schema.Struct({ id, kind: Schema.Literal("open"), input: photo }),
  Schema.Struct({
    id,
    kind: Schema.Literal("edit"),
    input: Schema.Struct({
      session: Schema.String,
      id: Schema.String,
      value: Schema.Union([Schema.Number, Schema.String]),
    }),
  }),
  Schema.Struct({
    id,
    kind: Schema.Literal("save"),
    input: Schema.Struct({
      session: Schema.String,
      target: Schema.declare(isFileHandle),
    }),
  }),
  Schema.Struct({
    id,
    kind: Schema.Literal("close"),
    input: Schema.Struct({
      session: Schema.String,
      discard: Schema.optional(Schema.Boolean),
    }),
  }),
]);
