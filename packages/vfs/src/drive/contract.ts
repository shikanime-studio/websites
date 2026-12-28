import { Context, Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
  HttpApiSchema,
} from "effect/http-api";
import { EntrySchema, FileSchema, FolderSchema } from "../entry";
import { Denied, ReadErrors, WriteErrors } from "../errors";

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

export const UsageSchema = Schema.Struct({ used: Count, quota: Count });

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
>()("@shikanime-studio/vfs/DriveAccess", { error: Denied }) {}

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
