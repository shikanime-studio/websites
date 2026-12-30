import { TooFast } from "@shikanime-studio/app/access/too-fast";
import { Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
} from "effect/http-api";

export const TransferRowSchema = Schema.Struct({
  id: Schema.String,
  filename: Schema.String,
  /** What the files are of, when the app that sent them said it. */
  title: Schema.String,
  /** The app that sent them, or null for this site. */
  sentWith: Schema.NullOr(Schema.String),
  size: Schema.Number,
  downloads: Schema.Number,
  unseen: Schema.Number,
  expiresAt: Schema.String,
});
export type TransferRow = (typeof TransferRowSchema)["Type"];

/** What is behind a link. Nothing is once it has expired. */
export const TransferMetaSchema = Schema.Struct({
  files: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      filename: Schema.String,
      size: Schema.Number,
    }),
  ),
  title: Schema.String,
  live: Schema.Boolean,
});

/** The files can't go behind a link, however often it is asked. */
export class TransferRefused extends Schema.TaggedError<TransferRefused>()(
  "TransferRefused",
  {
    /**
     * They are not files that can be sent, there is no room left for them, or
     * the link has other files behind it.
     */
    reason: Schema.Literals(["invalid", "full", "taken"]),
  },
  { httpApiStatus: 409 },
) {}

export class CreateTransfer extends HttpApiEndpoint.post(
  "createTransfer",
  "/transfers",
  {
    payload: Schema.Struct({
      id: Schema.optional(Schema.String),
      files: Schema.Array(
        Schema.Struct({
          filename: Schema.String,
          size: Schema.Number,
        }),
      ),
    }),
    success: Schema.Struct({
      url: Schema.String,
      /** The positions of the files whose contents are there already. */
      arrived: Schema.Array(Schema.Number),
    }),
    error: [HttpApiError.InternalServerError, TransferRefused, TooFast],
  },
) {}

export class GetTransferMeta extends HttpApiEndpoint.get(
  "getTransferMeta",
  "/transfers/:id/meta",
  {
    params: Schema.Struct({ id: Schema.String }),
    success: TransferMetaSchema,
  },
) {}

export class ListMyTransfers extends HttpApiEndpoint.get(
  "listMyTransfers",
  "/transfers",
  {
    error: HttpApiError.InternalServerError,
    success: Schema.Array(TransferRowSchema),
  },
) {}

export class MarkSeen extends HttpApiEndpoint.post(
  "markSeen",
  "/transfers/mark-seen",
  { error: HttpApiError.InternalServerError },
) {}

export class RevokeTransfer extends HttpApiEndpoint.delete(
  "revokeTransfer",
  "/transfers/:id",
  {
    params: Schema.Struct({ id: Schema.String }),
    error: HttpApiError.InternalServerError,
    success: Schema.Void,
  },
) {}

export class TransfertGroup extends HttpApiGroup.make("transfert", {
  topLevel: true,
}).add(
  CreateTransfer,
  GetTransferMeta,
  ListMyTransfers,
  MarkSeen,
  RevokeTransfer,
) {}

export class TransfertApi extends HttpApi.make("transfert").add(
  TransfertGroup,
) {}
