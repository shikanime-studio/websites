import { SignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  DetailsChangeSchema,
  DetailsSchema,
  MAX_PASSWORD_LENGTH,
} from "./details";
import { EmailLink, Recipient } from "./recipients";
import { LinkGone } from "./sending";
import { TransferId } from "./transfer";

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
  /** Whether they can be saved as one zip. Large ones go one by one. */
  zip: Schema.Boolean,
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
) {}

/** The files can't go behind a link, however often it is asked. */
export class TransferRefused extends Schema.TaggedError<TransferRefused>()(
  "TransferRefused",
  {
    /**
     * They are not files that can be sent, the sender has no room left for
     * them or everyone together has none, or the link has other files. For
     * files in Boites: one changed or is gone, or the sender does not let
     * Transfert have them any more.
     */
    reason: Schema.Literals([
      "invalid",
      "full",
      "studioFull",
      "taken",
      "changed",
      "notAllowed",
    ]),
  },
) {}

/** Boites did not say whether it keeps the files. Asking again goes on. */
export class BoitesAway extends Schema.TaggedError<BoitesAway>()(
  "BoitesAway",
  {},
) {}

const link = { id: TransferId };
const Password = Schema.String.check(Schema.isMaxLength(MAX_PASSWORD_LENGTH));

/** What the pages of Transfert ask its server about links. */
export class TransfertRpcs extends RpcGroup.make(
  /**
   * Reserves the files. Their contents go to `/api/t`, but for those that stay
   * in the sender's own Boites.
   */
  Rpc.make("createTransfer", {
    payload: {
      id: Schema.optional(Schema.String),
      files: Schema.Array(
        Schema.Struct({
          filename: Schema.String,
          size: Schema.Number,
          /** What Boites calls the contents of a file that is there. */
          revision: Schema.optional(Schema.String),
        }),
      ),
      details: Schema.optional(DetailsSchema),
      recipients: Schema.optional(Schema.Array(Schema.String)),
    },
    success: Schema.Struct({
      url: Schema.String,
      /** The positions of the files whose contents are there already. */
      arrived: Schema.Array(Schema.Number),
    }),
    error: Schema.Union([TransferRefused, TooFast, BoitesAway]),
  }),
  Rpc.make("changeTransfer", {
    payload: { ...link, change: DetailsChangeSchema },
    error: LinkGone,
  }),
  /** Emails a link, and says how it went for each address. */
  Rpc.make("emailTransfer", {
    payload: { ...link, ...EmailLink.fields },
    success: Schema.Array(Recipient),
    error: LinkGone,
  }),
  Rpc.make("listMyTransfers", { success: Schema.Array(TransferRowSchema) }),
  Rpc.make("markSeen"),
  /** Deletes a link of who is signed in, with its files. */
  Rpc.make("revokeTransfer", { payload: link }),
)
  .middleware(SignedIn)
  .add(
    Rpc.make("getTransferMeta", {
      payload: { id: Schema.String },
      success: TransferMetaSchema,
    }),
    /** Gives the password of a link. The answer has a cookie that opens it. */
    Rpc.make("unlockTransfer", {
      payload: { ...link, password: Password },
      error: Schema.Union([WrongPassword, LinkGone, TooFast]),
    }),
  ) {}
