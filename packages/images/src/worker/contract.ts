import { cloned, isObjectWith } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";
import { LensProfileSchema } from "../codec/sensor/lens-profile";
import {
  AddedEffectSchema,
  FoundPeopleSchema,
  GraphSchema,
  PictureIdSchema,
  ScopeKindSchema,
  Shortfalls,
  ViewSchema,
} from "../engine";
import {
  AlreadyOpen,
  CopyDamaged,
  DrawFailed,
  EditRefused,
  EffectRefused,
  NoGpu,
  NotOpen,
  OutOfGpuMemory,
  PhotoChanged,
  StorageFailed,
  TooManyPixels,
  UnreadablePhoto,
} from "../errors";
import { ExportOptionsSchema, WatermarkSchema } from "../output";

/** Everything the image worker can be asked, and what it answers with. */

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
const Levels = cloned(Schema.is(Schema.Struct({ r: Bars, g: Bars, b: Bars })));
const CellsOf = Schema.NullOr(Schema.Uint8Array);
const Cells = cloned(
  Schema.is(Schema.Struct({ waveform: CellsOf, vectorscope: CellsOf })),
);

const photo = {
  file: FileSchema,
  mimeType: Schema.optional(Schema.String),
};

const drawnWith = {
  /** Ids of those to draw with. Without them, all that the worker has. */
  plugins: Schema.optional(Schema.Array(Schema.String)),
  /** Effects that the worker does not have. */
  added: Schema.optional(Schema.Array(AddedEffectSchema)),
  /** Loaded photos, by the picture that overlays name. */
  pictures: Schema.optional(Schema.Record(PictureIdSchema, Schema.String)),
};

/** The steps of a graph, for a file that has each as a layer. */
const NamedStepsSchema = Schema.Struct({
  original: Schema.String,
  names: Schema.Array(Schema.String),
});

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
  /** Whether there is a GPU to draw with. */
  Rpc.make("gpu", {
    success: Schema.Struct({ largestSide: Schema.Finite }),
    error: DrawError,
  }),
  /** Decode a photo onto the GPU. */
  Rpc.make("load", {
    payload: photo,
    success: Schema.Struct({
      photo: Schema.String,
      width: Schema.Finite,
      height: Schema.Finite,
      lens: Schema.optional(LensProfileSchema),
      shortfall: Schema.optional(Schema.Literals(Shortfalls)),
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
        ...drawnWith,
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
      options: Schema.Struct({
        ...ExportOptionsSchema.fields,
        ...drawnWith,
        named: Schema.optional(NamedStepsSchema),
        packet: Schema.optional(Schema.Uint8Array),
        watermark: Schema.optional(WatermarkSchema),
      }),
    },
    success: BlobSchema,
    error: Schema.Union([DrawError, TooManyPixels]),
  }),
  /** Tell who is in a loaded photo, or with `null` forget it. */
  Rpc.make("people", {
    payload: {
      photo: Schema.String,
      found: Schema.NullOr(cloned(Schema.is(FoundPeopleSchema))),
    },
    error: NotOpen,
  }),
  /** Whether an effect draws, before a photo is drawn with it. */
  Rpc.make("tryEffect", {
    payload: { effect: AddedEffectSchema },
    error: Schema.Union([DrawError, EffectRefused]),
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
