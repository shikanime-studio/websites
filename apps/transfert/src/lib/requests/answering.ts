import type { SendStep } from "@shikanime-studio/foundation/sending/files";
import type { AnswerFailure } from "./answer-files";
import { Data } from "effect";

/** Files that someone sends for a request. */
interface Picked {
  /** Of the answer. Trying again goes on with the same one. */
  readonly id: string;
  readonly files: readonly File[];
}

/** Where someone is on the way from files to who asked for them. */
export type Answering = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Choosing: {};
  /** Files are chosen, with why they did not arrive the last time. */
  Writing: Picked & { readonly failure: AnswerFailure | null };
  Working: Picked & { readonly step: SendStep };
  Sent: { readonly count: number };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Answering = Data.taggedEnum<Answering>();

/** What moves someone on. */
export type AnsweringEvent = Data.TaggedEnum<{
  /** With all files that are chosen now, and an id for them. */
  Choose: Picked;
  /** Sending begins, or has got further. */
  Progress: { readonly step: SendStep };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Stop: {};
  Fail: { readonly failure: AnswerFailure };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Finish: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const AnsweringEvent = Data.taggedEnum<AnsweringEvent>();

const isWorking = Answering.$is("Working");

/** Back to the same files. */
const writing = (
  { id, files }: Picked,
  failure: AnswerFailure | null,
): Answering => Answering.Writing({ id, files, failure });

const progress = (state: Answering, step: SendStep): Answering => {
  if (!isWorking(state) && !Answering.$is("Writing")(state)) return state;
  return Answering.Working({ id: state.id, files: state.files, step });
};

/** Every event leads to a state, from every state. */
export const next = (state: Answering, event: AnsweringEvent): Answering =>
  AnsweringEvent.$match(event, {
    Choose: (picked) =>
      picked.files.length === 0 ? Answering.Choosing() : writing(picked, null),
    Progress: ({ step }) => progress(state, step),
    Stop: () => (isWorking(state) ? writing(state, null) : state),
    Fail: ({ failure }) => (isWorking(state) ? writing(state, failure) : state),
    Finish: () =>
      isWorking(state) ? Answering.Sent({ count: state.files.length }) : state,
  });
