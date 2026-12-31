import type { Language, WordKey } from "@shikanime-studio/design/i18n";
import type { useSendingWords } from "./words";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { FileSize } from "@shikanime-studio/std";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { NotKept } from "@shikanime-studio/transfert-sdk/handover";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import {
  MaxFileBytes,
  MaxFiles,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Match, Schema } from "effect";
import { capacityWords } from "../capacity-words";

/**
 * Everything that can keep files from being sent with a link. Each keeps its
 * type from where it happens to the page, which has its own words for it.
 */

/**
 * Transfert does not open in this browser, or does not say what can be read.
 */
export class TransfertAway extends Schema.TaggedError<TransfertAway>()(
  "TransfertAway",
  { cause: Schema.Defect() },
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

export const SendFailure = Schema.Union([
  FileEmpty,
  FileNotStored,
  FilesTooLarge,
  FileUnread,
  LinkGone,
  NoAnswer,
  NoRoom,
  NotKept,
  NotSignedIn,
  OtherFiles,
  StudioFull,
  TooFast,
  TooManyFiles,
  TransfertAway,
]);
// eslint-disable-next-line ts/no-redeclare
export type SendFailure = (typeof SendFailure)["Type"];

type Say = ReturnType<typeof useSendingWords>;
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
    NoAnswer: (failure) => {
      const met = capacityIn(failure, Date.now());
      return met === null ? plain(failure) : capacityWords(met, language);
    },
    NoRoom: plain,
    NotKept: plain,
    NotSignedIn: plain,
    OtherFiles: plain,
    StudioFull: plain,
    TooFast: plain,
    TooManyFiles: ({ _tag, count }) =>
      say(`failure.${_tag}`, { count, most: MaxFiles }),
    TransfertAway: plain,
  })(failure);
};
