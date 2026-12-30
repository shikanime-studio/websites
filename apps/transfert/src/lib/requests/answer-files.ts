import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type {
  FileToSend,
  SendStep,
} from "@shikanime-studio/foundation/sending/files";
import type { StoreFile } from "@shikanime-studio/foundation/sending/store-file";
import type {
  Answer,
  RequestGone,
} from "@shikanime-studio/transfert-sdk/requests";
import type { requestsClient } from "./requests-client";
import { putFiles } from "@shikanime-studio/foundation/sending/files";
import { Effect, Match } from "effect";

/** Everything that can keep files from who asked for them. */
export type AnswerFailure =
  | RequestGone
  | Exclude<
      SendFailure,
      {
        readonly _tag: "NotKept" | "NotSignedIn" | "TransfertAway";
      }
    >;
type OwnFailure = Extract<
  AnswerFailure,
  { readonly _tag: "LinkGone" | "NoRoom" | "RequestGone" | "TooFast" }
>;
type SharedFailure = Exclude<AnswerFailure, OwnFailure>;

/**
 * What to say of a failure: some of it is not the fault of who sends, and they
 * have to hear that it is about the other one. A new one without words does not
 * compile.
 */
export const answerFailureWords = (
  failure: AnswerFailure,
  own: (failure: OwnFailure) => string,
  shared: (failure: SharedFailure) => string,
): string =>
  Match.typeTags<AnswerFailure, string>()({
    FileEmpty: shared,
    FileNotStored: shared,
    FilesTooLarge: shared,
    FileUnread: shared,
    LinkGone: own,
    NoAnswer: shared,
    NoRoom: own,
    OtherFiles: shared,
    RequestGone: own,
    StudioFull: shared,
    TooFast: own,
    TooManyFiles: shared,
  })(failure);

type Answering = Omit<(typeof Answer)["Type"], "files"> & {
  readonly files: readonly FileToSend[];
};

/** Sends files to who asked for them, who is told once all of them are there. */
export const answerFiles = (
  {
    answer,
    finish,
    store,
  }: Pick<typeof requestsClient, "answer" | "finish"> & {
    readonly store: StoreFile;
  },
  { files, ...said }: Answering,
  report: (step: SendStep) => void,
): Effect.Effect<void, AnswerFailure> =>
  putFiles(
    { store },
    (files) =>
      // The files go to this site itself.
      Effect.map(answer({ ...said, files }), (link) => ({ ...link, site: "" })),
    files,
    new Map(),
    report,
  ).pipe(Effect.flatMap(finish));
