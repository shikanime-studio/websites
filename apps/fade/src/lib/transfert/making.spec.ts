import { SendStep } from "@shikanime-studio/foundation/sending/files";
import { EmailOutcome } from "@shikanime-studio/transfert-sdk/recipients";
import { Cause } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Making, MakingEvent, next } from "./making";

const cause = Cause.die("No");
const recipients = fc.uniqueArray(
  fc.record({
    address: fc.emailAddress(),
    outcome: fc.constantFrom(...EmailOutcome.literals),
  }),
  { selector: ({ address }) => address, maxLength: 5 },
);
const link = fc.record({
  id: fc.string(),
  url: fc.webUrl(),
  hasPassword: fc.boolean(),
  recipients,
});
const step = fc
  .record({ done: fc.nat(), total: fc.nat() })
  .map((of) => SendStep.Preparing(of));
/** What comes from the sending itself, however late. */
const told = fc.oneof(
  step.map((step) => MakingEvent.Progress({ step })),
  link.map((link) => MakingEvent.Finish({ link })),
  recipients.map((recipients) => MakingEvent.Email({ recipients })),
  fc.constantFrom(MakingEvent.Fail({ cause }), MakingEvent.Stop()),
);
const anywhere = fc
  .array(
    fc.oneof(
      told,
      step.map((step) => MakingEvent.Start({ step })),
    ),
  )
  .map((events) =>
    events.reduce<Making>(
      (state, event) => next(state, event),
      Making.Writing({ cause: null }),
    ),
  );

describe("next", () => {
  it("lets nothing that comes late change what was stopped", async () => {
    await fc.assert(
      fc.property(anywhere, step, fc.array(told), (from, step, late) => {
        const working = next(from, MakingEvent.Start({ step }));
        expect(working).toEqual(Making.Working({ step }));
        const stopped = next(working, MakingEvent.Stop());
        expect(stopped).toEqual(Making.Writing({ cause: null }));
        for (const event of late) expect(next(stopped, event)).toBe(stopped);
      }),
    );
  });

  it("says why it failed, until it is tried again", async () => {
    await fc.assert(
      fc.property(anywhere, step, link, (from, step, link) => {
        const start = MakingEvent.Start({ step });
        const failed = next(next(from, start), MakingEvent.Fail({ cause }));
        expect(failed).toEqual(Making.Writing({ cause }));
        const ready = next(next(failed, start), MakingEvent.Finish({ link }));
        expect(ready).toEqual(Making.Ready({ link }));
      }),
    );
  });

  it("keeps everyone it was emailed to, as they were last heard of", async () => {
    await fc.assert(
      fc.property(link, recipients, (link, strangers) => {
        const again = link.recipients
          .slice(1)
          .map(({ address }) => ({ address, outcome: "sent" as const }));
        const known = new Set(link.recipients.map(({ address }) => address));
        const others = strangers.filter(({ address }) => !known.has(address));
        const event = MakingEvent.Email({ recipients: [...others, ...again] });
        expect(next(Making.Ready({ link }), event)).toEqual(
          Making.Ready({
            link: {
              ...link,
              recipients: [...link.recipients.slice(0, 1), ...again],
            },
          }),
        );
      }),
    );
  });
});
