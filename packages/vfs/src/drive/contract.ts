import { Context, Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
  HttpApiSchema,
} from "effect/http-api";
import { EntrySchema, FileSchema, FolderSchema } from "../entry";
import { Denied, ReadErrors, Unavailable, WriteErrors } from "../errors";

/**
 * What the studio's drive can be asked.
 *
 * A write is an upload that is begun, filled part by part, and then takes its
 * place in one step. Until that step nobody can see it.
 */

/** The id of the folder that holds everything else, for everyone. */
export const Root = "root";

/** Bytes in every part but the last. R2 wants at least 5 MiB. */
export const PartSize = 8 * 1024 * 1024;

export const partCount = (size: number): number => Math.ceil(size / PartSize);

/** How long this part of a file of `size` bytes has to be. */
export const partLength = (size: number, part: number): number =>
  Math.max(0, Math.min(PartSize, size - part * PartSize));

const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const CountText = Schema.FiniteFromString.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0),
);

export const UsageSchema = Schema.Struct({
  used: Count,
  /** Null where there is no limit. */
  quota: Schema.NullOr(Count),
  /**
   * Whose drive it is, as a name that says nothing. What waits on a device goes
   * to no other. The folder of a project has none.
   */
  whose: Schema.optional(Schema.String),
});

export const UploadSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("create"),
    folder: Schema.String,
    name: Schema.String,
    size: Count,
  }),
  Schema.Struct({
    kind: Schema.Literal("replace"),
    id: Schema.String,
    over: Schema.optional(Schema.String),
    size: Count,
  }),
]);
export type Upload = typeof UploadSchema.Type;

export class DriveOwner extends Context.Service<
  DriveOwner,
  { readonly id: string }
>()("@shikanime-studio/vfs/DriveOwner") {}

/** Who asks. Each request is about the files of this person, and no others. */
export class DriveAccess extends HttpApiMiddleware.Service<
  DriveAccess,
  { provides: DriveOwner }
>()("@shikanime-studio/vfs/DriveAccess", {
  error: Schema.Union([Denied, Unavailable]),
}) {}

const byId = { id: Schema.String };

export class DriveGroup extends HttpApiGroup.make("drive", { topLevel: true })
  .add(
    HttpApiEndpoint.get("usage", "/usage", {
      success: UsageSchema,
      error: ReadErrors,
    }),
    HttpApiEndpoint.get("list", "/folders/:id", {
      params: byId,
      success: Schema.Array(EntrySchema),
      error: ReadErrors,
    }),
    HttpApiEndpoint.post("makeFolder", "/folders/:id", {
      params: byId,
      payload: Schema.Struct({ name: Schema.String }),
      success: FolderSchema,
      error: WriteErrors,
    }),
    HttpApiEndpoint.get("stat", "/entries/:id", {
      params: byId,
      success: EntrySchema,
      error: ReadErrors,
    }),
    HttpApiEndpoint.delete("remove", "/entries/:id", {
      params: byId,
      error: ReadErrors,
    }),
    HttpApiEndpoint.get("read", "/entries/:id/content", {
      params: byId,
      query: {
        offset: Schema.optional(CountText),
        length: Schema.optional(CountText),
      },
      success: HttpApiSchema.StreamUint8Array(),
      error: ReadErrors,
    }),
    HttpApiEndpoint.post("begin", "/uploads", {
      payload: UploadSchema,
      success: Schema.Struct({ upload: Schema.String }),
      error: WriteErrors,
    }),
    HttpApiEndpoint.put("fill", "/uploads/:id/:part", {
      params: { ...byId, part: CountText },
      payload: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
      error: WriteErrors,
    }),
    HttpApiEndpoint.post("finish", "/uploads/:id", {
      params: byId,
      success: FileSchema,
      error: WriteErrors,
    }),
    HttpApiEndpoint.delete("cancel", "/uploads/:id", {
      params: byId,
      error: ReadErrors,
    }),
  )
  .middleware(DriveAccess) {}

export class DriveApi extends HttpApi.make("drive")
  .add(DriveGroup)
  .prefix("/api/drive") {}

/**
 * The folder of a project that several people share. It is a drive of its own,
 * with the same API at another address, and a root of its own.
 */
export const ProjectFolderSchema = Schema.Struct({
  /** The project, as Accounts knows it. */
  id: Schema.String,
  name: Schema.String,
  /** The name of who made it, in whose drive the files count. */
  owner: Schema.String,
  isMine: Schema.Boolean,
  /** Whether who asks can add files. They can always look. */
  canAdd: Schema.Boolean,
});
export type ProjectFolder = typeof ProjectFolderSchema.Type;

/** They did not let Transfert see their projects yet, or not any more. */
export class NotConnected extends Schema.TaggedError<NotConnected>()(
  "NotConnected",
  {},
  { httpApiStatus: 409 },
) {}

/**
 * The folder in it for photos that are done, apart from those they were made
 * from. The apps agree on the name, so that each finds what another put there.
 */
export const FinishedFolder = "Finished";

/** Where people see the folder of a project, below the address of the drive. */
export const projectPath = (project: string): string =>
  `/projects/${encodeURIComponent(project)}`;

/** `Denied` is for who is not signed in. */
export class FoldersAccess extends HttpApiMiddleware.Service<
  FoldersAccess,
  { provides: DriveOwner }
>()("@shikanime-studio/vfs/FoldersAccess", { error: Denied }) {}

/** Which projects of someone have a folder. */
export class ProjectFoldersApi extends HttpApi.make("project-folders")
  .add(
    HttpApiGroup.make("folders", { topLevel: true })
      .add(
        HttpApiEndpoint.get("folders", "/projects", {
          success: Schema.Array(ProjectFolderSchema),
          error: [NotConnected, Unavailable],
        }),
      )
      .middleware(FoldersAccess),
  )
  .prefix("/api") {}
