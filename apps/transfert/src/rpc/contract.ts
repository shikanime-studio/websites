import { NotSignedIn } from "@shikanime-studio/foundation/auth/session";
import {
  DetailsChangeSchema,
  DetailsSchema,
  MAX_PASSWORD_LENGTH,
} from "@shikanime-studio/sdk/details";
import { EmailLink, Recipient } from "@shikanime-studio/sdk/recipients";
import { LinkGone } from "@shikanime-studio/sdk/sending";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
} from "effect/http-api";

/** What it takes to get the files: the link alone, or a password as well. */
const AccessSchema = Schema.Literals(["link", "password"]);
export type Access = (typeof AccessSchema)["Type"];

/** A link that someone sent, and that still works. */
export const TransferRowSchema = Schema.Struct({
  id: Schema.String,
  /** Of the first file. */
  filename: Schema.String,
  fileCount: Schema.Number,
  /** What the files are of, or empty when nobody said it. */
  title: Schema.String,
  message: Schema.String,
  access: AccessSchema,
  /** The app that sent them, or null for this site. */
  sentWith: Schema.NullOr(Schema.String),
  size: Schema.Number,
  downloads: Schema.Number,
  unseen: Schema.Number,
  expiresAt: Schema.String,
  /** Who it was emailed to. */
  recipients: Schema.Array(Recipient),
});
export type TransferRow = (typeof TransferRowSchema)["Type"];

/** What is behind a link, for who may see it. */
const OpenTransferSchema = Schema.TaggedStruct("open", {
  files: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      filename: Schema.String,
      size: Schema.Number,
    }),
  ),
  title: Schema.String,
  message: Schema.String,
  expiresAt: Schema.String,
});

export const TransferMetaSchema = Schema.Union([
  OpenTransferSchema,
  /** It says nothing of the files until the password is given. */
  Schema.TaggedStruct("locked", {}),
  /** It came by a request, and who looks is not who asked. */
  Schema.TaggedStruct("private", {}),
  /** It was revoked, its time is over, or it never was. */
  Schema.TaggedStruct("gone", {}),
]);
export type TransferMeta = (typeof TransferMetaSchema)["Type"];

/** This is not the password of the link. */
export class WrongPassword extends Schema.TaggedError<WrongPassword>()(
  "WrongPassword",
  {},
  { httpApiStatus: 403 },
) {}

/** The files can't go behind a link, however often it is asked. */
export class TransferRefused extends Schema.TaggedError<TransferRefused>()(
  "TransferRefused",
  {
    /**
     * They are not files that can be sent, the sender has no room left for
     * them or everyone together has none, or the link has other files.
     */
    reason: Schema.Literals(["invalid", "full", "studioFull", "taken"]),
  },
  { httpApiStatus: 409 },
) {}

/** What the server refuses, each with a type of its own. */
export const Refused = Schema.Union([
  LinkGone,
  NotSignedIn,
  TooFast,
  TransferRefused,
  WrongPassword,
]);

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
      details: Schema.optional(DetailsSchema),
      recipients: Schema.optional(Schema.Array(Schema.String)),
    }),
    success: Schema.Struct({
      url: Schema.String,
      /** The positions of the files whose contents are there already. */
      arrived: Schema.Array(Schema.Number),
    }),
    error: [NotSignedIn, TransferRefused, TooFast],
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

/** Gives the password of a link. The answer has a cookie that opens it. */
export class UnlockTransfer extends HttpApiEndpoint.post(
  "unlockTransfer",
  "/transfers/:id/unlock",
  {
    params: Schema.Struct({ id: Schema.String }),
    payload: Schema.Struct({
      password: Schema.String.check(Schema.isMaxLength(MAX_PASSWORD_LENGTH)),
    }),
    success: HttpApiSchema.NoContent,
    error: [WrongPassword, LinkGone, TooFast],
  },
) {}

export class ChangeTransfer extends HttpApiEndpoint.patch(
  "changeTransfer",
  "/transfers/:id",
  {
    params: Schema.Struct({ id: Schema.String }),
    payload: DetailsChangeSchema,
    success: Schema.Void,
    error: [NotSignedIn, LinkGone],
  },
) {}

/** Emails a link, and says how it went for each address. */
export class EmailTransfer extends HttpApiEndpoint.post(
  "emailTransfer",
  "/transfers/:id/emails",
  {
    params: Schema.Struct({ id: Schema.String }),
    payload: EmailLink,
    success: Schema.Array(Recipient),
    error: [NotSignedIn, LinkGone],
  },
) {}

export class ListMyTransfers extends HttpApiEndpoint.get(
  "listMyTransfers",
  "/transfers",
  {
    error: NotSignedIn,
    success: Schema.Array(TransferRowSchema),
  },
) {}

export class MarkSeen extends HttpApiEndpoint.post(
  "markSeen",
  "/transfers/mark-seen",
  { error: NotSignedIn },
) {}

export class RevokeTransfer extends HttpApiEndpoint.delete(
  "revokeTransfer",
  "/transfers/:id",
  {
    params: Schema.Struct({ id: Schema.String }),
    error: NotSignedIn,
    success: Schema.Void,
  },
) {}

export class TransfertGroup extends HttpApiGroup.make("transfert", {
  topLevel: true,
}).add(
  CreateTransfer,
  ChangeTransfer,
  EmailTransfer,
  GetTransferMeta,
  UnlockTransfer,
  ListMyTransfers,
  MarkSeen,
  RevokeTransfer,
) {}

export class TransfertApi extends HttpApi.make("transfert").add(
  TransfertGroup,
) {}
