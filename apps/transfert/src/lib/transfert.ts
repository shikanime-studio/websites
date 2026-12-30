import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { Schema } from "effect";
import { Addresses } from "./emails/recipients";

/** How many days a link can last, from when it is made or changed. */
export const LifetimesInDays = [1, 3, 7, 30] as const;
export const LifetimeSchema = Schema.Literals(LifetimesInDays);
export type Lifetime = (typeof LifetimeSchema)["Type"];

/** For who does not choose. */
export const USUAL_LIFETIME: Lifetime = 7;

/** Hard cap per upload (bytes), for this site as for the other apps. */
export const MAX_UPLOAD_SIZE = MaxFileBytes;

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

export function expiryDate(now: Date, days: Lifetime = USUAL_LIFETIME): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 2000;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 128;

const TitleSchema = Schema.String.check(Schema.isMaxLength(MAX_TITLE_LENGTH));
const MessageSchema = Schema.String.check(
  Schema.isMaxLength(MAX_MESSAGE_LENGTH),
);
export const PasswordSchema = Schema.String.check(
  Schema.isMinLength(MIN_PASSWORD_LENGTH),
  Schema.isMaxLength(MAX_PASSWORD_LENGTH),
);

/** What a sender says of a link besides its files. */
export const DetailsSchema = Schema.Struct({
  /** Empty when only the names of the files say what they are. */
  title: TitleSchema,
  message: MessageSchema,
  /** Null when the link is all it takes. */
  password: Schema.NullOr(PasswordSchema),
  days: LifetimeSchema,
});
export type Details = (typeof DetailsSchema)["Type"];

export const usualDetails: Details = {
  title: "",
  message: "",
  password: null,
  days: USUAL_LIFETIME,
};

/** The same for a link that is there. What is left out stays as it is. */
export const DetailsChangeSchema = Schema.Struct({
  title: Schema.optional(TitleSchema),
  message: Schema.optional(MessageSchema),
  password: Schema.optional(Schema.NullOr(PasswordSchema)),
  /** Counted from now. */
  days: Schema.optional(LifetimeSchema),
});
export type DetailsChange = (typeof DetailsChangeSchema)["Type"];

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
