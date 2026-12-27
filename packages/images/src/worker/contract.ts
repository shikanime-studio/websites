import { Schema, SchemaGetter } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";
import { LensProfileSchema } from "../codec/raf/raf-lens";
import {
  ExportOptionsSchema,
  GraphSchema,
  ScopeKindSchema,
  ViewSchema,
} from "../engine";
import {
  AlreadyOpen,
  CopyDamaged,
  DrawFailed,
  EditRefused,
  NoGpu,
  NotOpen,
  OutOfGpuMemory,
  PhotoChanged,
  StorageFailed,
  UnreadablePhoto,
} from "../errors";

/** Everything the image worker can be asked, and what it answers with. */

/**
 * A value that crosses to the worker as it is, since the browser can clone it:
 * a file goes over by reference, without its bytes.
 */
const cloned = <A>(is: (value: unknown) => value is A) =>
  Schema.declare(is, {
    toCodecJson: () =>
      Schema.link<A>()(Schema.Any, {
        decode: SchemaGetter.passthrough(),
        encode: SchemaGetter.passthrough(),
      }),
  });

const isObjectWith =
  <A>(...keys: string[]) =>
  (value: unknown): value is A =>
    typeof value === "object" &&
    value !== null &&
    keys.every((key) => key in value);

const BlobSchema = cloned((value): value is Blob => value instanceof Blob);
const FileSchema = cloned((value): value is File => value instanceof File);
const FileHandle = cloned(
  isObjectWith<FileSystemFileHandle>("createWritable", "getFile"),
);
const Bitmap = cloned(isObjectWith<ImageBitmap>("width", "height", "close"));
const Tags = cloned(
  Schema.is(
    Schema.Array(
      Schema.Struct({ tagId: Schema.Finite, value: Schema.Unknown }),
    ),
  ),
);
const Bars = Schema.Array(Schema.Finite);
const Levels = cloned(
  Schema.is(Schema.Struct({ r: Bars, g: Bars, b: Bars })),
);
const CellsOf = Schema.NullOr(Schema.Uint8Array);
const Cells = cloned(
  Schema.is(Schema.Struct({ waveform: CellsOf, vectorscope: CellsOf })),
);

const photo = {
  file: FileSchema,
  mimeType: Schema.optional(Schema.String),
};

/** Ids of those to draw with. Without them, all that the worker has. */
const plugins = Schema.optional(Schema.Array(Schema.String));

const sides = { width: Schema.Finite, height: Schema.Finite };

const FieldValue = Schema.Union([Schema.Finite, Schema.String]);

/** What drawing can fail with, once a photo is open. */
const DrawError = Schema.Union([
  DrawFailed,
  NoGpu,
  NotOpen,
  OutOfGpuMemory,
  UnreadablePhoto,
]);

export class ImageRpcs extends RpcGroup.make(
  Rpc.make("exif", {
    payload: photo,
    success: Tags,
    error: UnreadablePhoto,
  }),
  /** A small WebP. */
  Rpc.make("thumbnail", {
    payload: { ...photo, longEdge: Schema.Finite },
    success: BlobSchema,
    error: UnreadablePhoto,
  }),
  /** Decode a photo onto the GPU. */
  Rpc.make("load", {
    payload: photo,
    success: Schema.Struct({
      photo: Schema.String,
      width: Schema.Finite,
      height: Schema.Finite,
      lens: Schema.optional(LensProfileSchema),
    }),
    error: DrawError,
  }),
  /** Draw a loaded photo through a graph of overlays. */
  Rpc.make("render", {
    payload: {
      photo: Schema.String,
      overlays: GraphSchema,
      options: Schema.Struct({
        longEdge: Schema.Finite,
        view: Schema.optional(ViewSchema),
        histogram: Schema.optional(Schema.Boolean),
        scopes: Schema.optional(Schema.Array(ScopeKindSchema)),
        maskOf: Schema.optional(Schema.Finite),
        plugins,
      }),
    },
    success: Schema.Struct({
      // A frame is moved to the page, not copied.
      bitmap: Transferable.schema(Bitmap, (bitmap) => [bitmap]),
      area: Schema.Struct({
        ...sides,
        left: Schema.Finite,
        top: Schema.Finite,
      }),
      whole: Schema.Struct(sides),
      histogram: Schema.NullOr(Levels),
      scopes: Schema.NullOr(Cells),
    }),
    error: DrawError,
  }),
  /** A loaded photo with its edits, as a new file. */
  Rpc.make("export", {
    payload: {
      photo: Schema.String,
      overlays: GraphSchema,
      options: Schema.Struct({ ...ExportOptionsSchema.fields, plugins }),
    },
    success: BlobSchema,
    error: DrawError,
  }),
  Rpc.make("unload", { payload: { photo: Schema.String } }),
  /** Start editing: copy the photo aside, or pick up its unsaved edits. */
  Rpc.make("open", {
    payload: photo,
    success: Schema.Struct({
      session: Schema.String,
      status: Schema.Literals(["fresh", "restored"]),
      fields: Schema.Record(Schema.String, FieldValue),
    }),
    error: Schema.Union([AlreadyOpen, StorageFailed]),
  }),
  /** Change one field, writing only its bytes. */
  Rpc.make("edit", {
    payload: { session: Schema.String, id: Schema.String, value: FieldValue },
    success: Schema.NullOr(FieldValue),
    error: Schema.Union([CopyDamaged, EditRefused, NotOpen]),
  }),
  /** Copy the changed bytes to the photo the user picked. */
  Rpc.make("save", {
    payload: { session: Schema.String, target: FileHandle },
    success: Schema.Struct({ bytesWritten: Schema.Finite }),
    error: Schema.Union([CopyDamaged, NotOpen, PhotoChanged, StorageFailed]),
  }),
  Rpc.make("close", {
    payload: { session: Schema.String, discard: Schema.Boolean },
    error: Schema.Union([NotOpen, StorageFailed]),
  }),
) {}
