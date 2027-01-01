import { Schema, Struct } from "effect";
import { DetailsSchema } from "./details";

/** The files that an app sends with Transfert, as pages know them too. */

const MiB = 1024 ** 2;
/** The most that one file can hold. Cloudflare takes no larger request. */
export const MaxFileBytes = 100 * MiB;

/** The most files behind one link. */
export const MaxFiles = 50;

export const TransferId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]{20}$/, { message: "Expected a transfer" }),
);

const Length = 20;

/** An id for a transfer, made of ten random bytes. */
export const newTransferId = (random: () => Uint8Array): string =>
  Array.from(random(), (byte) => byte.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, Length);

export const randomTransferId = (): string =>
  newTransferId(() => crypto.getRandomValues(new Uint8Array(10)));

export const SentFile = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(255)),
  size: Schema.Int.check(
    Schema.isBetween({ minimum: 1, maximum: MaxFileBytes }),
  ),
});

export const NewTransfer = Schema.Struct({
  /**
   * Made by who sends, so that asking twice makes one link and goes on from
   * where the first time stopped.
   */
  id: Schema.optional(TransferId),
  /** What the files are of, for the sender and for who receives them. */
  title: Schema.String.check(Schema.isMaxLength(200)),
  files: Schema.Array(SentFile).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MaxFiles),
  ),
  /** What else is said of the link. The usual when it is left out. */
  details: Schema.optional(
    Schema.Struct(Struct.omit(DetailsSchema.fields, ["title"])),
  ),
});

export const OpenedTransfer = Schema.Struct({
  id: TransferId,
  /** In milliseconds. Nobody can get the files after it. */
  expiresAt: Schema.Int,
  /**
   * Puts files behind this link, and does nothing else. With it a browser sends
   * them straight to Transfert, as the bearer token of `fileUrl`.
   */
  uploadKey: Schema.String,
  /** The positions of the files that are there already. */
  arrived: Schema.Array(Schema.Int),
});

/** Where file `position` of a transfer is put, with `PUT` and its size. */
export const fileUrl = (
  site: string,
  transfer: string,
  position: number,
): string => `${site}/api/sending/transfers/${transfer}/${String(position)}`;

/** Where people get the files. */
export const transferUrl = (site: string, transfer: string): string =>
  `${site}/t/${transfer}`;
