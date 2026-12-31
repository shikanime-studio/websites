import { answerApp } from "@shikanime-studio/foundation/handover/answer";
import {
  HandoverRpcs,
  NotKept,
  OutcomeSchema,
  OutcomeUnknown,
} from "@shikanime-studio/transfert-sdk/handover";
import { Effect, Schema } from "effect";

/**
 * The page of Transfert that Fade opens out of sight, for the tests: the real
 * contract, with a test behind it that sees what was handed over. It is built
 * by `transfert.ts`, and runs in the browser.
 */

const readOutcome = Schema.decodeUnknownEffect(OutcomeSchema);

const send = (path: string, body: BodyInit | null) =>
  Effect.tryPromise(async () => {
    const answer = await fetch(path, { method: "POST", body });
    if (!answer.ok) throw new Error(String(answer.status));
    const said: unknown = await answer.json();
    return said;
  });

Effect.runFork(
  answerApp(
    "fade",
    HandoverRpcs.toLayer({
      keep: ({ files, ...said }) =>
        Effect.gen(function* () {
          for (const [at, { content }] of files.entries()) {
            yield* send(`/kept/${said.id}/${String(at)}`, content);
          }
          const names = files.map(({ name }) => name);
          yield* send("/kept", JSON.stringify({ ...said, names }));
        }).pipe(Effect.mapError((cause) => new NotKept({ cause }))),
      became: ({ id }) =>
        send(`/became/${id}`, null).pipe(
          Effect.flatMap(readOutcome),
          Effect.mapError((cause) => new OutcomeUnknown({ cause })),
        ),
    }),
  ),
);
