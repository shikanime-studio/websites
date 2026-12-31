// @vitest-environment node
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { Opened, Writer } from "./tickets";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { NoAccount, NoTicket } from "@shikanime-studio/support-sdk/contract";
import {
  FeedbackApp,
  FeedbackFull,
} from "@shikanime-studio/support-sdk/feedback";
import { Cause, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tickets } from "../../schema";
import { openDatabase } from "../database-fixture";
import {
  answerTicket,
  assignTicket,
  keptFor,
  listAll,
  listOwn,
  longestTitle,
  mostInADay,
  mostShown,
  mostWrittenInADay,
  openTicket,
  readTicket,
  settleTicket,
  titleOf,
} from "./tickets";

const start = Date.UTC(2026, 0, 1);
const second = 1000;
const day = 24 * 60 * 60 * second;
const run = Effect.runPromise;

const failureOf = async (work: Effect.Effect<unknown, unknown>) => {
  const exit = await Effect.runPromiseExit(work);
  return Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
};

const app = fc.constantFrom<SiteName>(...FeedbackApp.literals);
const message = fc
  .string({ minLength: 1, maxLength: 60, unit: "grapheme" })
  .map((text) => text.trim())
  .filter((text) => text !== "");
const person = fc.constantFrom(
  { id: "ann", name: "Ann" },
  { id: "ben", name: "Ben" },
);
const writer = fc.oneof(
  person.map((one): Writer => ({ _tag: "Account", ...one })),
  fc
    .option(fc.emailAddress())
    .map((replyEmail): Writer => ({ _tag: "Stranger", replyEmail })),
);
const written = fc.record({ app, message, writer });
const helper = fc.constantFrom(
  { id: "hal", name: "Hal" },
  { id: "ivy", name: "Ivy" },
);
const wrote = { app: "fade", message: "Hello" } as const;
const ann: Writer = { _tag: "Account", id: "ann", name: "Ann" };

const nth = fc.nat({ max: 5 });
const step = fc.oneof(
  fc.record({ _tag: fc.constant("Open" as const), written }),
  fc.record({ _tag: fc.constant("Help" as const), nth, helper, message }),
  fc.record({ _tag: fc.constant("Write" as const), nth, person, message }),
  fc.record({
    _tag: fc.constant("Settle" as const),
    nth,
    state: fc.constantFrom("open" as const, "closed" as const),
  }),
  fc.record({
    _tag: fc.constant("Assign" as const),
    nth,
    helper: fc.option(helper),
  }),
);

interface Kept {
  id: string;
  writer: Writer;
  state: "open" | "answered" | "closed";
  helper: { id: string; name: string } | null;
  said: string[];
  changedAt: number;
}

describe("the tickets of Support", () => {
  it("hold what each side wrote, and say whose turn it is", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 20 }), async (steps) => {
        const db = openDatabase();
        const kept: Kept[] = [];
        for (const [index, each] of steps.entries()) {
          const now = start + index * second;
          const at = new Date(now);
          if (each._tag === "Open") {
            const id = await run(openTicket(db, each.written, at));
            kept.push({
              ...{ id, writer: each.written.writer, state: "open" },
              ...{ helper: null, changedAt: now },
              said: [each.written.message],
            });
            continue;
          }
          const one = kept[each.nth];
          if (!one) continue;
          const asHelper = { id: one.id, as: "helper" } as const;
          switch (each._tag) {
            case "Help": {
              const failure = await failureOf(
                answerTicket(
                  db,
                  asHelper,
                  { author: each.helper, message: each.message },
                  at,
                ),
              );
              // An answer to who has no account would reach nobody.
              if (one.writer._tag === "Stranger") {
                expect(failure).toBeInstanceOf(NoAccount);
                break;
              }
              expect(failure).toBeNull();
              one.said.push(each.message);
              one.state = "answered";
              one.helper ??= each.helper;
              one.changedAt = now;
              break;
            }
            case "Write": {
              const { person, message } = each;
              const opened: Opened = {
                ...{ id: one.id, as: "writer" },
                writer: person.id,
              };
              const failure = await failureOf(
                answerTicket(db, opened, { author: person, message }, at),
              );
              const isTheirs =
                one.writer._tag === "Account" && one.writer.id === person.id;
              if (!isTheirs) {
                expect(failure).toBeInstanceOf(NoTicket);
                break;
              }
              expect(failure).toBeNull();
              one.said.push(message);
              one.state = "open";
              one.changedAt = now;
              break;
            }
            case "Settle":
              await run(settleTicket(db, asHelper, each.state, at));
              one.state = each.state;
              one.changedAt = now;
              break;
            case "Assign":
              await run(assignTicket(db, one.id, each.helper));
              one.helper = each.helper;
          }
        }
        for (const one of kept) {
          const { ticket } = await run(
            readTicket(db, { id: one.id, as: "helper" }),
          );
          const { state, helper, changedAt } = one;
          expect(ticket).toMatchObject({ state, helper, changedAt });
          expect(ticket.messages.map(({ message }) => message)).toEqual(
            one.said,
          );
          expect(ticket.title).toBe(titleOf(one.said[0] ?? ""));
        }
        const newest = [...kept].sort((a, b) => b.changedAt - a.changedAt);
        const idsWhere = (is: (one: Kept) => boolean) =>
          newest.filter(is).map(({ id }) => id);
        for (const state of ["open", "answered", "closed"] as const) {
          for (const helper of [undefined, null, "hal"] as const) {
            const found = await listAll(db, { state, helper });
            expect(found.map(({ id }) => id)).toEqual(
              idsWhere(
                (one) =>
                  one.state === state &&
                  (helper === undefined || (one.helper?.id ?? null) === helper),
              ),
            );
          }
        }
        expect((await listOwn(db, "ann")).map(({ id }) => id)).toEqual(
          idsWhere(
            ({ writer }) => writer._tag === "Account" && writer.id === "ann",
          ),
        );
      }),
      { numRuns: 60 },
    );
  });

  it("have an end each day, for everyone together", async () => {
    await fc.assert(
      fc.asyncProperty(
        written,
        fc.integer({ min: 1, max: 2 * (day / second) }),
        async (written, wait) => {
          const db = openDatabase();
          const at = new Date(start);
          await db.insert(tickets).values(
            Array.from({ length: mostInADay }, (_, id) => ({
              ...{ id: String(id), sentFrom: written.app },
              ...{ state: "open" as const, openedAt: at, changedAt: at },
            })),
          );
          const later = new Date(start + wait * second);
          const failure = await failureOf(openTicket(db, written, later));
          expect(failure instanceof FeedbackFull).toBe(wait * second < day);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("take only so much from who wrote them, in a day", async () => {
    const db = openDatabase();
    const id = await run(
      openTicket(db, { ...wrote, writer: ann }, new Date(start)),
    );
    const opened = { id, as: "writer", writer: "ann" } as const;
    const more = (at: number) =>
      failureOf(
        answerTicket(
          db,
          opened,
          { author: ann, message: "More" },
          new Date(at),
        ),
      );
    for (let at = 1; at < mostWrittenInADay; at += 1) {
      expect(await more(start + at * second)).toBeNull();
    }
    expect(await more(start + day - second)).toBeInstanceOf(TooFast);
    expect(await more(start + 2 * day)).toBeNull();
  });

  it("are erased with all in them, a year after the last change", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: keptFor / second }),
        fc.integer({ min: 0, max: 2 * (keptFor / second) }),
        async (changed, wait) => {
          const db = openDatabase();
          const open = (at: number) =>
            run(openTicket(db, { ...wrote, writer: ann }, new Date(at)));
          const id = await open(start);
          const changedAt = start + changed * second;
          const opened = { id, as: "helper" } as const;
          await run(settleTicket(db, opened, "open", new Date(changedAt)));
          await open(changedAt + wait * second);
          const failure = await failureOf(readTicket(db, opened));
          expect(failure instanceof NoTicket).toBe(wait * second > keptFor);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("are shown a page at a time", async () => {
    const db = openDatabase();
    for (let at = 0; at <= mostShown; at += 1) {
      const one = { ...wrote, message: String(at), writer: ann };
      await run(openTicket(db, one, new Date(start + at * day)));
    }
    const shown = await listOwn(db, "ann");
    expect(shown).toHaveLength(mostShown);
    expect(shown[0]?.title).toBe(String(mostShown));
  });
});

it("has the first line of a ticket as its title, cut where it is long", async () => {
  await fc.assert(
    fc.property(fc.string({ unit: "grapheme", maxLength: 200 }), (text) => {
      const title = titleOf(text);
      const [line = ""] = text.trim().split("\n");
      expect(Array.from(title).length).toBeLessThanOrEqual(longestTitle);
      expect(line.trim().startsWith(title.replace(/…$/, ""))).toBe(true);
    }),
  );
});
