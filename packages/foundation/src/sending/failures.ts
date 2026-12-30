import type { WordKey } from "@shikanime-studio/design/i18n";
import type { useSendingWords } from "./words";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/sdk/sending";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { MaxFileBytes, MaxFiles } from "@shikanime-studio/sdk/transfer";
import { FileSize } from "@shikanime-studio/std";
import { Match, Schema } from "effect";

/**
 * Everything that can keep files from being sent with a link. Each keeps its
 * type from where it happens to the page, which has its own words for it.
 */

/** The app may not use Transfert for this person, or not any more. */
export class NotConnected extends Schema.TaggedError<NotConnected>()(
  "NotConnected",
  {},
) {}

/**
 * Transfert does not answer, or not with what can be read. Why is in the logs
 * of the app, and is no matter of the page.
 */
export class TransfertAway extends Schema.TaggedError<TransfertAway>()(
  "TransfertAway",
  {},
) {}

/** The app itself gave no answer, as without a connection. */
export class NoAnswer extends Schema.TaggedError<NoAnswer>()("NoAnswer", {
  cause: Schema.Defect(),
}) {}

export class TooManyFiles extends Schema.TaggedError<TooManyFiles>()(
  "TooManyFiles",
  { count: Schema.Int },
) {}

export class FileEmpty extends Schema.TaggedError<FileEmpty>()("FileEmpty", {
  name: Schema.String,
}) {}

export class FilesTooLarge extends Schema.TaggedError<FilesTooLarge>()(
  "FilesTooLarge",
  { size: Schema.Number },
) {}

/** The app that has the file could not give its contents. */
export class FileUnread extends Schema.TaggedError<FileUnread>()("FileUnread", {
  name: Schema.String,
  cause: Schema.Defect(),
}) {}

/** `status` is what Transfert answered, or null when nothing came back. */
export class FileNotStored extends Schema.TaggedError<FileNotStored>()(
  "FileNotStored",
  { name: Schema.String, status: Schema.NullOr(Schema.Int) },
) {}

/** The browser refused to open the tab where this is allowed. */
export class NoTab extends Schema.TaggedError<NoTab>()("NoTab", {}) {}

export const SendFailure = Schema.Union([
  FileEmpty,
  FileNotStored,
  FilesTooLarge,
  FileUnread,
  LinkGone,
  NoAnswer,
  NoRoom,
  NotConnected,
  NotSignedIn,
  NoTab,
  OtherFiles,
  StudioFull,
  TooFast,
  TooManyFiles,
  TransfertAway,
]);
// eslint-disable-next-line ts/no-redeclare
export type SendFailure = (typeof SendFailure)["Type"];

type Say = ReturnType<typeof useSendingWords>;
type Language = Parameters<typeof FileSize.format>[1];
type FailureKey = Extract<
  WordKey<typeof useSendingWords>,
  `failure.${SendFailure["_tag"]}`
>;

/** What went wrong and what helps. An error without words does not compile. */
export const failureWords = (
  failure: SendFailure,
  say: Say,
  language: Language,
): string => {
  const plain = ({ _tag }: SendFailure) =>
    say(`failure.${_tag}` satisfies FailureKey);
  const named = ({ _tag, name }: FileEmpty | FileNotStored | FileUnread) =>
    say(`failure.${_tag}`, { name });
  return Match.typeTags<SendFailure, string>()({
    FileEmpty: named,
    FileNotStored: named,
    FilesTooLarge: ({ _tag, size }) =>
      say(`failure.${_tag}`, {
        size: FileSize.format(size, language),
        most: FileSize.format(MaxFileBytes, language),
      }),
    FileUnread: named,
    LinkGone: plain,
    NoAnswer: plain,
    NoRoom: plain,
    NotConnected: plain,
    NotSignedIn: plain,
    NoTab: plain,
    OtherFiles: plain,
    StudioFull: plain,
    TooFast: plain,
    TooManyFiles: ({ _tag, count }) =>
      say(`failure.${_tag}`, { count, most: MaxFiles }),
    TransfertAway: plain,
  })(failure);
};
