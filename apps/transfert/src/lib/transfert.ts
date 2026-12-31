import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import {
  DetailsSchema,
  USUAL_LIFETIME,
} from "@shikanime-studio/transfert-sdk/details";
import { Addresses } from "@shikanime-studio/transfert-sdk/recipients";
import {
  MaxFileBytes,
  MaxFiles,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Schema } from "effect";

/** Hard cap per upload (bytes), for this site as for the other apps. */
export const MAX_UPLOAD_SIZE = MaxFileBytes;

/** The id of a transfer, from the server or from the device that sends it. */
export const TransferIdSchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-z]{20}$/),
);

export function expiryDate(now: Date, days: Lifetime = USUAL_LIFETIME): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

/** The files of one transfer. */
export const UploadIntentSchema = Schema.Struct({
  /** Of the device that sends them, so that it can ask twice for one link. */
  id: Schema.optional(TransferIdSchema),
  files: Schema.Array(
    Schema.Struct({
      filename: Schema.String.check(
        Schema.isMinLength(1),
        Schema.isMaxLength(255),
      ),
      size: Schema.Int.check(
        Schema.isBetween({ minimum: 1, maximum: MAX_UPLOAD_SIZE }),
      ),
    }),
  ).check(Schema.isMinLength(1), Schema.isMaxLength(MaxFiles)),
  details: Schema.optional(DetailsSchema),
  /** Who the link is emailed to, once the files are there. */
  recipients: Schema.optional(Addresses),
});
