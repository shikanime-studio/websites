import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { Schema } from "effect";

/** Transfer lifetime in days. */
export const TRANSFER_TTL_DAYS = 7;

/** Hard cap per upload (bytes), for this site as for the other apps. */
export const MAX_UPLOAD_SIZE = MaxFileBytes;

/** Per-user quota: sum of sizes of live transfers. */
export const USER_QUOTA_BYTES = 512 * 1024 * 1024;

export const TRANSFER_ID_LENGTH = 20;

/** Transfer id: URL-safe base36, crypto-random. */
export function newTransferId(random: () => Uint8Array): string {
  const bytes = random();
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(36).padStart(2, "0");
  }
  return out.slice(0, TRANSFER_ID_LENGTH);
}

/** The id of a transfer, from the server or from the device that sends it. */
export const TransferIdSchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-z]{20}$/),
);

export const randomTransferId = (): string =>
  newTransferId(() => crypto.getRandomValues(new Uint8Array(10)));

export function expiryDate(now: Date): Date {
  return new Date(now.getTime() + TRANSFER_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export interface UploadIntent {
  id: string;
  filename: string;
  size: number;
  expiresAt: string;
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
});
