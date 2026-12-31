import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { EmailOutcome } from "@shikanime-studio/transfert-sdk/recipients";
import type { Platform } from "../../testings/platform";
import type { LinkSender } from "./link-email";
import { Email, Mailer } from "@shikanime-studio/email";
import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import { Effect, Layer, Schema as S } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { newPerson, startPlatform, storesOf } from "../../testings/platform";
import { usualEmails } from "../../testings/policy";
import {
  findTransfer,
  reserveTransfer,
  sentTransfers,
} from "../transfer-store";
import { emailLink } from "./link-email";

/** Emailing links, with Cloudflare's own database, run here. */

vi.setConfig({ testTimeout: 30_000 });
const runs = { numRuns: 20 };

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const Site = "https://transfert.test";
const toAddress = S.decodeUnknownSync(Email.Address);

const word = fc.stringMatching(/^[a-z][a-z0-9]{1,8}$/);
const someone = fc.uniqueArray(
  fc.tuple(word, word).map(([name, host]) => toAddress(`${name}@${host}.com`)),
  { minLength: 1, maxLength: 6 },
);
const details: fc.Arbitrary<Details> = fc.record({
  title: fc.oneof(fc.constant(""), fc.stringMatching(/^[a-z<&"{}]{1,30}$/)),
  message: fc.oneof(fc.constant(""), fc.string({ maxLength: 200 })),
  password: fc.option(fc.stringMatching(/^secret-[A-Z0-9]{12}$/)),
  days: fc.constantFrom(...LifetimesInDays),
});
const language = fc.constantFrom("en", "fr", "ja");

async function newSender(): Promise<LinkSender> {
  const { id, name, email } = await newPerson(platform, "Mika");
  return { person: id, name, email };
}

async function newLink(sender: LinkSender, said?: Details) {
  const store = storesOf(platform);
  const { db } = store;
  const files = [{ filename: "a.jpg", size: 1 }];
  const made = await reserveTransfer(store, sender.person, files, {
    ...{ most: 1000, mostOfAll: 1000 ** 4 },
    details: said,
  });
  const link =
    typeof made === "string" ? null : await findTransfer(db, made.id);
  if (!link) throw new Error("There is no link");
  return { db, link };
}

/** A service that answers as it is told for each address, and keeps the rest. */
function service(
  answerFor: (
    to: string,
  ) => Effect.Effect<void, Mailer.Refused | Mailer.Unavailable>,
) {
  const sent: Email.Email[] = [];
  const layer = Layer.succeed(Mailer.Mailer, {
    send: (email) =>
      Effect.map(answerFor(email.to), () => {
        sent.push(email);
      }),
  });
  return { sent, layer };
}
const takesAll = () => Effect.void;

describe("a link that is emailed", () => {
  it("goes to each of them alone, and never with its password", async () => {
    await fc.assert(
      fc.asyncProperty(
        someone,
        details,
        language,
        async (to, said, language) => {
          const sender = await newSender();
          const { db, link } = await newLink(sender, said);
          const { sent, layer } = service(takesAll);
          const email = { site: Site, sender, link, language };
          const tell = Effect.provide(
            emailLink(db, email, to, usualEmails),
            layer,
          );
          const all = to.map((email) => ({ email, outcome: "sent" }));
          expect(await Effect.runPromise(tell)).toEqual(all);
          // Asking again sends nothing again.
          expect(await Effect.runPromise(tell)).toEqual(all);

          expect(sent.map(({ to }) => to).sort()).toEqual([...to].sort());
          for (const { text, html, replyTo } of sent) {
            expect(replyTo).toBe(sender.email);
            for (const form of [text, html]) {
              expect(form).toContain(`${Site}/t/${link.transfer.id}`);
              if (said.password) expect(form).not.toContain(said.password);
            }
            expect(text).toContain(said.title);
            expect(text).toContain(said.message);
          }
        },
      ),
      runs,
    );
  });

  it("says for each address how it went, and what failed can go later", async () => {
    const outcome = fc.constantFrom(
      "sent",
      "refused",
      "unreachable",
      "unavailable",
    );
    await fc.assert(
      fc.asyncProperty(
        someone,
        fc.array(outcome, { minLength: 6, maxLength: 6 }),
        async (to, outcomes) => {
          const sender = await newSender();
          const { db, link } = await newLink(sender);
          const answers = new Map(
            to.map((one, at) => [`${one}`, outcomes[at]]),
          );
          const { layer } = service((one) => {
            const code = "TOLD";
            const answer = answers.get(one);
            if (answer === "refused") return new Mailer.Refused({ code });
            if (answer === "unreachable")
              return new Mailer.Refused({
                code: "E_RECIPIENT_PLAN_RESTRICTED",
              });
            if (answer === "unavailable")
              return new Mailer.Unavailable({ code });
            return Effect.void;
          });
          const email = { site: Site, sender, link, language: "en" as const };
          const told = to.map((one, at) => ({
            email: one,
            outcome: outcomes[at],
          }));
          expect(
            await Effect.runPromise(
              Effect.provide(emailLink(db, email, to, usualEmails), layer),
            ),
          ).toEqual(told);
          const kept = async () =>
            (await sentTransfers(db, sender.person))[0]?.recipients.map(
              ({ email, outcome }) => ({ email, outcome }),
            );
          expect(await kept()).toEqual(
            told.sort((a, b) => (a.email < b.email ? -1 : 1)),
          );

          const later = service(takesAll);
          await Effect.runPromise(
            Effect.provide(emailLink(db, email, to, usualEmails), later.layer),
          );
          expect(later.sent).toHaveLength(
            told.filter(({ outcome }) => outcome !== "sent").length,
          );
          expect(
            (await kept())?.every(({ outcome }) => outcome === "sent"),
          ).toBe(true);
        },
      ),
      runs,
    );
  });

  it("reaches nobody without a service", async () => {
    await fc.assert(
      fc.asyncProperty(someone, async (to) => {
        const sender = await newSender();
        const { db, link } = await newLink(sender);
        const email = { site: Site, sender, link, language: "en" as const };
        expect(
          await Effect.runPromise(emailLink(db, email, to, usualEmails)),
        ).toEqual(to.map((email) => ({ email, outcome: "unreachable" })));
      }),
      runs,
    );
  });

  it("goes to so many in a day, whatever links they are of", async () => {
    const all = 3 * 6;
    const people = Array.from({ length: 6 }, (_, one) =>
      toAddress(`friend-${String(one)}@example.com`),
    );
    await fc.assert(
      fc.asyncProperty(fc.nat(all), async (mostEmails) => {
        const policy = { ...usualEmails, mostEmails };
        const sender = await newSender();
        const { sent, layer } = service(takesAll);
        const outcomes: EmailOutcome[] = [];
        for (let at = 0; at < 3; at++) {
          const { db, link } = await newLink(sender);
          const email = { site: Site, sender, link, language: "en" as const };
          const told = await Effect.runPromise(
            Effect.provide(emailLink(db, email, people, policy), layer),
          );
          outcomes.push(...told.map(({ outcome }) => outcome));
        }
        const count = (which: EmailOutcome) =>
          outcomes.filter((one) => one === which).length;
        expect(sent).toHaveLength(mostEmails);
        expect(count("sent")).toBe(mostEmails);
        expect(count("tooMany")).toBe(all - mostEmails);
      }),
      runs,
    );
  });
});
