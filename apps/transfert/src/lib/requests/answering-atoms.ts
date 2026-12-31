import type { Answer } from "@shikanime-studio/transfert-sdk/requests";
import type { FnContext } from "effect/reactivity/Atom";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import { storeFile } from "@shikanime-studio/foundation/sending/store-file";
import * as Machine from "@shikanime-studio/std/machine";
import { Effect } from "effect";
import { family, fn } from "effect/reactivity/Atom";
import { answerFiles } from "./answer-files";
import { Answering, AnsweringEvent, next } from "./answering";
import { requestsClient } from "./requests-client";

const server = { ...requestsClient, store: storeFile };

/** What someone says with their files. */
type Said = Pick<(typeof Answer)["Type"], "from" | "message">;

/** How far someone is with files for a request. */
export const answeringAtom = family((_request: string) =>
  Machine.make<Answering, AnsweringEvent>({
    initial: Answering.Choosing(),
    next,
  }),
);

/** Sends the files that are chosen for a request, once it is set to words. */
export const sendAnswerAtom = family((request: string) =>
  fn((said: Said, context: FnContext) => {
    const stateAtom = answeringAtom(request);
    const tell = (event: AnsweringEvent) => context.set(stateAtom, event);
    const state = context.registry.get(stateAtom);
    if (!Answering.$is("Writing")(state)) return Effect.void;
    const { id } = state;
    const files = state.files.map((file) => ({
      name: file.name,
      read: Effect.succeed(file),
    }));
    const report = (step: SendStep) => tell(AnsweringEvent.Progress({ step }));
    report(SendStep.Preparing({ done: 0, total: files.length }));
    return answerFiles(server, { request, id, files, ...said }, report).pipe(
      Effect.match({
        onFailure: (failure) => tell(AnsweringEvent.Fail({ failure })),
        onSuccess: () => tell(AnsweringEvent.Finish()),
      }),
    );
  }),
);
