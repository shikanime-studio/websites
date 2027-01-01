import { Schema } from "effect";

/** What is asked of Google Drive, of version 3 of its API, and its answers. */

export const GoogleSite = "https://www.googleapis.com";

/** The name that Google has for the top of someone's drive. */
export const Root = "root";

export const FolderType = "application/vnd.google-apps.folder";
/** Documents, sheets and the like are not files: they have no bytes. */
const NativeTypes = "application/vnd.google-apps.";

const MiB = 1024 ** 2;
/** Google takes parts that are a multiple of 256 KiB. */
export const PartSize = 8 * MiB;

export const GoogleFileSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  mimeType: Schema.String,
  /** As text, since it may be larger than a number of JSON can be. */
  size: Schema.optionalKey(Schema.String),
  createdTime: Schema.String,
  modifiedTime: Schema.String,
  /** Another one for each content. */
  headRevisionId: Schema.optionalKey(Schema.String),
  /** In the bin, or in a folder that is. */
  trashed: Schema.Boolean,
});
export type GoogleFile = typeof GoogleFileSchema.Type;

export const GoogleFields = Object.keys(GoogleFileSchema.fields).join();

export const GoogleList = Schema.Struct({
  files: Schema.Array(GoogleFileSchema),
  nextPageToken: Schema.optionalKey(Schema.String),
});

export const GoogleProblem = Schema.Struct({
  error: Schema.Struct({
    errors: Schema.optionalKey(
      Schema.Array(Schema.Struct({ reason: Schema.String })),
    ),
  }),
});

/** Among the reasons for a refusal. */
export const TooFast = /RateLimitExceeded$/i;

export const isNative = ({ mimeType }: GoogleFile): boolean =>
  mimeType !== FolderType && mimeType.startsWith(NativeTypes);

const Special = /[\\']/g;

/** Text, as it is written in a search. */
export const quoted = (text: string): string =>
  `'${text.replace(Special, String.raw`\$&`)}'`;
