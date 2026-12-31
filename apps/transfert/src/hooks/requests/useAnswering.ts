import type { AnswerFailure } from "../../lib/requests/answer-files";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import { storeFile } from "@shikanime-studio/foundation/sending/store-file";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Data, Effect, Fiber } from "effect";
import { useEffect, useRef, useState } from "react";
import { answerFiles } from "../../lib/requests/answer-files";
import { requestsClient } from "../../lib/requests/requests-client";

/** Where someone is on the way from files to who asked for them. */
export type Stage = Data.TaggedEnum<{
  Writing: { readonly failure: AnswerFailure | null };
  Working: { readonly step: SendStep };
  Sent: { readonly count: number };
}>;
// eslint-disable-next-line ts/no-redeclare
export const Stage = Data.taggedEnum<Stage>();

const server = { ...requestsClient, store: storeFile };

/** Sends files for a request, once or as often as someone has more. */
export function useAnswering(request: string) {
  const [stage, setStage] = useState<Stage>(() =>
    Stage.Writing({ failure: null }),
  );
  const [files, setFiles] = useState<readonly File[]>([]);
  // Trying again goes on with the same files, and others are another answer.
  const [id, setId] = useState(randomTransferId);
  const workRef = useRef<Fiber.Fiber<void> | null>(null);
  const stop = () => {
    if (workRef.current) Effect.runFork(Fiber.interrupt(workRef.current));
    workRef.current = null;
  };
  useEffect(() => stop, []);
  const choose = (files: readonly File[]) => {
    setFiles(files);
    setId(randomTransferId());
    setStage(Stage.Writing({ failure: null }));
  };
  return {
    stage,
    files,
    choose,
    stop: () => {
      stop();
      setStage(Stage.Writing({ failure: null }));
    },
    send: (said: { readonly from: string; readonly message: string }) => {
      const step = SendStep.Preparing({ done: 0, total: files.length });
      setStage(Stage.Working({ step }));
      const sent = files.map((file) => ({
        name: file.name,
        read: Effect.succeed(file),
      }));
      workRef.current = Effect.runFork(
        answerFiles(server, { request, id, files: sent, ...said }, (step) =>
          setStage(Stage.Working({ step })),
        ).pipe(
          Effect.match({
            onFailure: (failure) => setStage(Stage.Writing({ failure })),
            onSuccess: () => {
              choose([]);
              setStage(Stage.Sent({ count: sent.length }));
            },
          }),
        ),
      );
    },
  };
}
