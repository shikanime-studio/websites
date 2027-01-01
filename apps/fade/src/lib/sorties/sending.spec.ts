import { SendStep } from "@shikanime-studio/foundation/sending/files";
import { Cause } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { next, Sending, SendingEvent } from "./sending";

const cause = Cause.die("No");
const sortie = fc.record({
  token: fc.string(),
  title: fc.string(),
  startsLocal: fc.constant(null),
  place: fc.constant(null),
});
const step = fc
  .record({ done: fc.nat(), total: fc.nat() })
  .map((of) => SendStep.Preparing(of));
/** What comes from the sending itself, however late. */
const told = fc.oneof(
  step.map((step) => SendingEvent.Progress({ step })),
  sortie.map((sortie) => SendingEvent.Finish({ sortie })),
  fc.constantFrom(SendingEvent.Fail({ cause }), SendingEvent.Stop()),
);
const anywhere = fc
  .array(
    fc.oneof(
      told,
      step.map((step) => SendingEvent.Start({ step })),
    ),
  )
  .map((events) =>
    events.reduce<Sending>(
      (state, event) => next(state, event),
      Sending.Choosing({ cause: null }),
    ),
  );

describe("next", () => {
  it("lets nothing that comes late change what was stopped", async () => {
    await fc.assert(
      fc.property(anywhere, step, fc.array(told), (from, step, late) => {
        const working = next(from, SendingEvent.Start({ step }));
        expect(working).toEqual(Sending.Working({ step }));
        const stopped = next(working, SendingEvent.Stop());
        expect(stopped).toEqual(Sending.Choosing({ cause: null }));
        for (const event of late) expect(next(stopped, event)).toBe(stopped);
      }),
    );
  });

  it("says why it failed, until it is tried again", async () => {
    await fc.assert(
      fc.property(anywhere, step, sortie, (from, step, sortie) => {
        const start = SendingEvent.Start({ step });
        const failed = next(next(from, start), SendingEvent.Fail({ cause }));
        expect(failed).toEqual(Sending.Choosing({ cause }));
        const sent = next(next(failed, start), SendingEvent.Finish({ sortie }));
        expect(sent).toEqual(Sending.Sent({ sortie }));
      }),
    );
  });
});
