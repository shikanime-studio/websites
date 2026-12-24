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

const numbers = Schema.Record(Schema.String, Schema.Number);
const shape = { softness: Schema.Number, inverted: Schema.Boolean };

const overlay = Schema.Struct({
  modules: Schema.Record(Schema.String, numbers),
  opacity: Schema.Number,
  mask: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("all") }),
    Schema.Struct({
      kind: Schema.Literal("linear"),
      angle: Schema.Number,
      position: Schema.Number,
      ...shape,
    }),
    Schema.Struct({
      kind: Schema.Literal("radial"),
      x: Schema.Number,
      y: Schema.Number,
      size: Schema.Number,
      ...shape,
    }),
  ]),
});

/**
 * postMessage payloads are untrusted: another frame can post anything. Decode
 * once at the boundary, so the handler only ever sees a well-formed request.
 */
export const ImageWorkerRequestSchema = Schema.Union([
  Schema.Struct({ id, kind: Schema.Literal("exif"), input: photo }),
  Schema.Struct({ id, kind: Schema.Literal("preview"), input: photo }),
  Schema.Struct({ id, kind: Schema.Literal("open"), input: photo }),
  Schema.Struct({ id, kind: Schema.Literal("load"), input: photo }),
  Schema.Struct({
    id,
    kind: Schema.Literal("thumbnail"),
    input: Schema.Struct({ ...photo.fields, longEdge: Schema.Number }),
  }),
  Schema.Struct({
    id,
    kind: Schema.Literal("render"),
    input: Schema.Struct({
      photo: Schema.Number,
      overlays: Schema.Array(overlay),
      options: Schema.Struct({
        longEdge: Schema.Number,
        histogram: Schema.optional(Schema.Boolean),
      }),
    }),
  }),
  Schema.Struct({
    id,
    kind: Schema.Literal("unload"),
    input: Schema.Struct({ photo: Schema.Number }),
  }),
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
