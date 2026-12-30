import * as QuietRpc from "@shikanime-studio/std/rpc";
import { Context, Schema } from "effect";
import { RpcGroup, RpcMiddleware, RpcSerialization } from "effect/rpc";
import { PartSize, UploadSchema } from "../drive/contract";
import { EntrySchema, FileSchema, FolderSchema } from "../entry";
import {
  BadName,
  Changed,
  Denied,
  InsideItself,
  NameTaken,
  ReadErrors,
  Unavailable,
  WriteErrors,
} from "../errors";

/**
 * What Boites can be asked. It keeps the files of every app, in boxes.
 *
 * Whatever makes something is asked with an id that the device chose. Asked
 * again with the same id, it makes nothing new and gives the same answer, so an
 * app that heard no answer asks again.
 */

/** The box that everyone has, for the files of their drive. */
export const DriveBox = "drive";

/** The most revisions that are kept under one id. */
export const MostKept = 5000;

const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

export const BoxId = Schema.String.check(Schema.isPattern(/^[\w-]{1,64}$/));
/** An id in Accounts. */
const Person = Schema.String.check(Schema.isPattern(/^[\w-]{1,64}$/));
/** An app, as Accounts knows it. */
const App = Person;
const NewId = Schema.String.check(Schema.isUUID());

/** Where contents can be: the storage of the studio, or someone's own. */
export const StorageSchema = Schema.Literals(["studio", "google"]);
export type StorageKind = typeof StorageSchema.Type;

export const BoxSchema = Schema.Struct({
  id: BoxId,
  /** Where new files go: our storage, or the one of its owner. */
  storage: StorageSchema,
  /** Bytes in all boxes of its owner, or in all of their own storage. */
  used: Count,
  /** What it can hold together. Null when there is no end to it. */
  quota: Schema.NullOr(Count),
});
export type Box = typeof BoxSchema.Type;

/** Where someone's new files can go, and where they go now. */
export const PlacesSchema = Schema.Struct({
  /**
   * Their Google Drive: `unavailable` where nobody can connect one, `none`
   * until they do, and `lost` when it does not let us in any more.
   */
  google: Schema.Literals(["unavailable", "none", "connected", "lost"]),
  /** Whether they have room in our own storage. */
  studio: Schema.Literals(["none", "room"]),
  chosen: StorageSchema,
});
export type Places = typeof PlacesSchema.Type;

/** An upload that waits for parts, or the file that it became. */
export const BegunSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("open"),
    /** The parts that are here already. */
    arrived: Schema.Array(Count),
    /** How many can be sent at once. With 1, they go in order. */
    together: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  }),
  Schema.Struct({ kind: Schema.Literal("done"), file: FileSchema }),
]);
export type Begun = typeof BegunSchema.Type;

/** Something in a box, and the folder that it is in. */
export const PlacedSchema = Schema.Struct({
  folder: Schema.String,
  entry: EntrySchema,
});
export type Placed = typeof PlacedSchema.Type;

/** What was deleted from a box and can be had back, the last one first. */
export const BinSchema = Schema.Struct({
  /** A folder stands for all that was deleted with it. */
  items: Schema.Array(
    Schema.Struct({
      ...PlacedSchema.fields,
      /** In milliseconds. */
      deletedAt: Schema.Finite,
    }),
  ),
  /** To ask for what was deleted before these. Null when there is no more. */
  next: Schema.NullOr(Count),
});
export type Bin = typeof BinSchema.Type;

/** The room that the boxes of each app take of someone's. */
export const AppsSchema = Schema.Array(
  Schema.Struct({ app: App, used: Count }),
);
export type Apps = typeof AppsSchema.Type;

/** What happened in a box since someone last asked. */
export const ChangesSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("changes"),
    /** What is new or different, and the folder that it is in. */
    changed: Schema.Array(PlacedSchema),
    removed: Schema.Array(Schema.String),
    /** To ask from here the next time. */
    next: Schema.String,
    /** There is more, to ask for at once. */
    more: Schema.Literals(["yes", "no"]),
  }),
  /** Too long ago to tell. Forget everything, and ask from the start. */
  Schema.Struct({ kind: Schema.Literal("reset") }),
]);
export type Changes = typeof ChangesSchema.Type;

/**
 * The app that asks, and the person it asks for, as Accounts knows them. Null
 * for an app that asks in its own name, with nobody signed in.
 */
export class BoxCaller extends Context.Service<
  BoxCaller,
  { readonly app: string; readonly person: string | null }
>()("@shikanime-studio/vfs/BoxCaller") {}

/** Refuses an app that nobody allowed to keep files. */
export class BoxAccess extends RpcMiddleware.Service<
  BoxAccess,
  { provides: BoxCaller }
>()("@shikanime-studio/vfs/BoxAccess", {
  error: Schema.Union([Denied, Unavailable]),
}) {}

const ReadError = Schema.Union(ReadErrors);
const WriteError = Schema.Union(WriteErrors);

/** A call is held in memory as a whole, so a file comes in parts. */
const PartSchema = Schema.Uint8Array.check(
  Schema.makeFilter(({ length }) => length <= PartSize, {
    expected: `at most ${String(PartSize)} bytes`,
  }),
);

const inBox = { box: BoxId };
const byId = { ...inBox, id: Schema.String };
const byNewId = { ...inBox, id: NewId };
/** Some of the bytes, or all of them when nothing is said. */
const some = {
  offset: Schema.optional(Count),
  length: Schema.optional(Count),
};

export const boxGroup = RpcGroup.make(
  QuietRpc.make("box", {
    payload: inBox,
    success: BoxSchema,
    error: ReadError,
  }),
  /**
   * A box that only the app that made it opens, for this person or in its own
   * name. In its own name it says whose room the files take.
   */
  QuietRpc.make("makeBox", {
    payload: { box: NewId, owner: Schema.optional(Person) },
    success: BoxSchema,
    error: ReadError,
  }),
  // The next four are for the page of Boites only.
  /** The apps that keep files for this person, and never what those are. */
  QuietRpc.make("apps", { success: AppsSchema, error: ReadError }),
  QuietRpc.make("places", { success: PlacesSchema, error: ReadError }),
  /** Where new files go from now on. Those that are there stay. */
  QuietRpc.make("choosePlace", {
    payload: { storage: StorageSchema },
    error: ReadError,
  }),
  /** Files in it stay there, and can't be read here until it is back. */
  QuietRpc.make("forgetGoogle", { error: ReadError }),
  QuietRpc.make("changes", {
    payload: { ...inBox, since: Schema.optional(Schema.String) },
    success: ChangesSchema,
    error: ReadError,
  }),
  QuietRpc.make("list", {
    payload: byId,
    success: Schema.Array(EntrySchema),
    error: ReadError,
  }),
  QuietRpc.make("makeFolder", {
    payload: { ...byNewId, folder: Schema.String, name: Schema.String },
    success: FolderSchema,
    error: WriteError,
  }),
  QuietRpc.make("stat", {
    payload: byId,
    success: EntrySchema,
    error: ReadError,
  }),
  /** Into the bin, with all it holds. */
  QuietRpc.make("remove", { payload: byId, error: ReadError }),
  /** Another name, another folder, or both. A folder goes with all it holds. */
  QuietRpc.make("move", {
    payload: { ...byId, folder: Schema.String, name: Schema.String },
    success: EntrySchema,
    error: Schema.Union([...ReadErrors, BadName, InsideItself, NameTaken]),
  }),
  QuietRpc.make("bin", {
    payload: { ...inBox, before: Schema.optional(Count) },
    success: BinSchema,
    error: ReadError,
  }),
  /**
   * Out of the bin, with all that was deleted with it. It gets another name if
   * its own is taken, and goes to the top if its folder is gone.
   */
  QuietRpc.make("putBack", {
    payload: byId,
    success: PlacedSchema,
    error: ReadError,
  }),
  /**
   * Erases something in the bin for good, or all of it when nothing is said.
   * What an app keeps stays until it lets go.
   */
  QuietRpc.make("erase", {
    payload: { ...inBox, id: Schema.optional(Schema.String) },
    error: ReadError,
  }),
  QuietRpc.make("read", {
    payload: { ...byId, ...some },
    success: Schema.Uint8Array,
    error: ReadError,
    stream: true,
  }),
  /** `Changed` when this id is of something else already. */
  QuietRpc.make("begin", {
    payload: { ...byNewId, what: UploadSchema },
    success: BegunSchema,
    error: WriteError,
  }),
  QuietRpc.make("fill", {
    payload: { ...byNewId, part: Count, bytes: PartSchema },
    error: WriteError,
  }),
  QuietRpc.make("finish", {
    payload: byNewId,
    success: FileSchema,
    error: WriteError,
  }),
  QuietRpc.make("cancel", { payload: byNewId, error: ReadError }),
  /**
   * Keeps these revisions of files, even once the files have another one or
   * are gone, until `letGo`. All of them, or none and `NotFound`. The app that
   * is the `reader` can then `readRevision` them and `letGo`, in its own name.
   */
  QuietRpc.make("keep", {
    payload: {
      ...byNewId,
      revisions: Schema.Array(Schema.String).check(
        Schema.isMinLength(1),
        Schema.isMaxLength(MostKept),
      ),
      reader: Schema.optional(App),
    },
    error: Schema.Union([...ReadErrors, Changed]),
  }),
  QuietRpc.make("letGo", { payload: byNewId, error: ReadError }),
  /**
   * The bytes of a revision that a file has, or that is kept. A file that was
   * deleted has its last one for as long as it can be had back.
   */
  QuietRpc.make("readRevision", {
    payload: { ...byId, ...some },
    success: Schema.Uint8Array,
    error: ReadError,
    stream: true,
  }),
).middleware(BoxAccess);

/** Where Boites answers. */
export const RpcPath = "/rpc";

/** How both sides write a call: as bytes, since most of it is bytes. */
export const layerBoxSerialization = RpcSerialization.layerSchemaBinary();
