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
import { Duration, Schema } from "effect";

/** Hard cap per upload (bytes), for this site as for the other apps. */
export const MAX_UPLOAD_SIZE = MaxFileBytes;

/** The id of a transfer, from the server or from the device that sends it. */
export const TransferIdSchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-z]{20}$/),
);

export function expiryDate(now: Date, days: Lifetime = USUAL_LIFETIME): Date {
  return new Date(now.getTime() + Duration.toMillis(Duration.days(days)));
}

/** A file that comes from the device, or that stays in Boites. */
interface Sized {
  readonly size: number;
  /** What Boites calls its contents, when it is there. */
  readonly revision?: string | undefined;
}

export const isOnDevice = ({ revision }: Sized): boolean =>
  revision === undefined;

/** The bytes that have to be sent. Files in Boites are where they stay. */
export const bytesToSend = (files: readonly Sized[]): number =>
  files.filter(isOnDevice).reduce((sum, { size }) => sum + size, 0);

/** The most files of Boites in a zip, each of which is asked for apart. */
const MostZipped = 40;

/** Whether the server can put them in one zip while someone downloads it. */
export const canZip = (
  files: readonly { readonly sizeBytes: number; readonly storedIn: string }[],
): boolean =>
  files.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0) <= MAX_UPLOAD_SIZE &&
  files.filter(({ storedIn }) => storedIn === "boites").length <= MostZipped;

const FileIntentSchema = Schema.Struct({
  filename: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(255)),
  size: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  revision: Schema.optional(Schema.String.check(Schema.isUUID())),
}).check(
  Schema.makeFilter(
    (file) => !isOnDevice(file) || file.size <= MAX_UPLOAD_SIZE,
  ),
);

/** The files of one transfer. */
export const UploadIntentSchema = Schema.Struct({
  /** Of the device that sends them, so that it can ask twice for one link. */
  id: Schema.optional(TransferIdSchema),
  files: Schema.Array(FileIntentSchema).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MaxFiles),
  ),
  details: Schema.optional(DetailsSchema),
  /** Who the link is emailed to, once the files are there. */
  recipients: Schema.optional(Addresses),
});
