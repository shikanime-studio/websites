import { Schema } from "effect";

/** The files that an app sends with Transfert, as pages know them too. */

/** The most that one file can hold. Cloudflare takes no larger request. */
export const MaxFileBytes = 100 * 1024 * 1024;

/** The most files behind one link. */
export const MaxFiles = 50;

export const TransferId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]{20}$/, { message: "Expected a transfer" }),
);

export const SentFile = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(255)),
  size: Schema.Int.check(
    Schema.isBetween({ minimum: 1, maximum: MaxFileBytes }),
  ),
});

export const NewTransfer = Schema.Struct({
  /** What the files are of, for the sender and for who receives them. */
  title: Schema.String.check(Schema.isMaxLength(200)),
  files: Schema.Array(SentFile).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MaxFiles),
  ),
});

export const OpenedTransfer = Schema.Struct({
  id: TransferId,
  /** In milliseconds. Nobody can get the files after it. */
  expiresAt: Schema.Int,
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
