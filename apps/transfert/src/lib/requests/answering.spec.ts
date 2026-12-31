import { NoAnswer } from "@shikanime-studio/foundation/sending/failures";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Answering, AnsweringEvent, next } from "./answering";

const failure = new NoAnswer({ cause: null });
const step = fc
  .record({ done: fc.nat(), total: fc.nat() })
  .map((of) => SendStep.Preparing(of));
const files = fc
  .array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 5 })
  .map((names) => names.map((name) => new File([name], name)));
const picked = fc.record({ id: fc.string(), files });

const event = fc.oneof(
  picked.map((some) => AnsweringEvent.Choose(some)),
  step.map((step) => AnsweringEvent.Progress({ step })),
  fc.constantFrom(
    AnsweringEvent.Choose({ id: "", files: [] }),
    AnsweringEvent.Stop(),
    AnsweringEvent.Fail({ failure }),
    AnsweringEvent.Finish(),
  ),
);
/** Wherever events can lead someone. */
const anywhere = fc
  .array(event)
  .map((events) =>
    events.reduce<Answering>(
      (state, event) => next(state, event),
      Answering.Choosing(),
    ),
  );

describe("next", () => {
  it("goes on with the same files after a stop or a failure", async () => {
    await fc.assert(
      fc.property(anywhere, picked, step, (from, some, step) => {
        const chosen = next(from, AnsweringEvent.Choose(some));
        expect(chosen).toEqual(Answering.Writing({ ...some, failure: null }));
        const working = next(chosen, AnsweringEvent.Progress({ step }));
        expect(working).toEqual(Answering.Working({ ...some, step }));
        expect(next(working, AnsweringEvent.Stop())).toEqual(chosen);
        expect(next(working, AnsweringEvent.Fail({ failure }))).toEqual(
          Answering.Writing({ ...some, failure }),
        );
        expect(next(working, AnsweringEvent.Finish())).toEqual(
          Answering.Sent({ count: some.files.length }),
        );
      }),
    );
  });

  it("never sends without files, nor moves when nothing is sent", async () => {
    await fc.assert(
      fc.property(anywhere, event, (from, event) => {
        const to = next(from, event);
        if (Answering.$is("Working")(to)) {
          expect(to.files.length).toBeGreaterThan(0);
        }
        const isOfSending = !AnsweringEvent.$is("Choose")(event);
        if (isOfSending && (from._tag === "Choosing" || from._tag === "Sent")) {
          expect(to).toBe(from);
        }
      }),
    );
  });
});
