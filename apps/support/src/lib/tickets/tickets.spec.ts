// @vitest-environment node
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { TicketPolicy } from "../policy";
import type { Opened, Writer } from "./tickets";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { NoAccount, NoTicket } from "@shikanime-studio/support-sdk/contract";
import {
  FeedbackApp,
  FeedbackFull,
} from "@shikanime-studio/support-sdk/feedback";
import { Cause, Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { openDatabase } from "../../testings/database";
import {
  answerTicket,
  assignTicket,
  listAll,
  listOwn,
  openTicket,
  readTicket,
  settleTicket,
  titleOf,
} from "./tickets";

const start = Date.UTC(2026, 0, 1);
const second = 1000;

/** Room for all that the steps below do, however they fall. */
const roomy: TicketPolicy = {
  keptFor: Duration.days(1),
  countedOver: Duration.hours(1),
  mostOpened: 100,
  mostWritten: 100,
  mostShown: 100,
  longestTitle: 20,
};
const at = (now: number, policy: TicketPolicy = roomy) => ({
  ...policy,
  now: new Date(now),
});
const seconds = fc.integer({ min: 1, max: 1_000_000 });
const tenYears = Duration.days(3650);
const few = fc.integer({ min: 0, max: 6 });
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

/** What a ticket should be. */
interface Kept {
  readonly id: string;
  readonly writer: Writer;
  readonly state: "open" | "answered" | "closed";
  readonly helper: { readonly id: string; readonly name: string } | null;
  readonly said: readonly string[];
  readonly changedAt: number;
}

type Step = typeof step extends fc.Arbitrary<infer T> ? T : never;
type StepOf<Tag extends Step["_tag"]> = Extract<Step, { _tag: Tag }>;
type Database = ReturnType<typeof openDatabase>;

async function open(db: Database, { written }: StepOf<"Open">, now: number) {
  const id = await run(openTicket(db, written, at(now)));
  return {
    id,
    writer: written.writer,
    state: "open",
    helper: null,
    said: [written.message],
    changedAt: now,
  } satisfies Kept;
}

async function help(
  db: Database,
  one: Kept,
  { helper, message }: StepOf<"Help">,
  now: number,
): Promise<Kept> {
  const opened = { id: one.id, as: "helper" } as const;
  const failure = await failureOf(
    answerTicket(db, opened, { author: helper, message }, at(now)),
  );
  // An answer to who has no account would reach nobody.
  if (one.writer._tag === "Stranger") {
    expect(failure).toBeInstanceOf(NoAccount);
    return one;
  }
  expect(failure).toBeNull();
  return {
    ...one,
    said: [...one.said, message],
    state: "answered",
    helper: one.helper ?? helper,
    changedAt: now,
  };
}

const isOf = ({ writer }: Kept, person: string) =>
  writer._tag === "Account" && writer.id === person;

async function write(
  db: Database,
  one: Kept,
  { person, message }: StepOf<"Write">,
  now: number,
): Promise<Kept> {
  const opened: Opened = { id: one.id, as: "writer", writer: person.id };
  const failure = await failureOf(
    answerTicket(db, opened, { author: person, message }, at(now)),
  );
  if (!isOf(one, person.id)) {
    expect(failure).toBeInstanceOf(NoTicket);
    return one;
  }
  expect(failure).toBeNull();
  const said = [...one.said, message];
  return { ...one, said, state: "open", changedAt: now };
}

/** Does it, and gives what the ticket should be after it. */
async function take(
  db: Database,
  one: Kept,
  each: Exclude<Step, { _tag: "Open" }>,
  now: number,
): Promise<Kept> {
  switch (each._tag) {
    case "Help":
      return help(db, one, each, now);
    case "Write":
      return write(db, one, each, now);
    case "Settle": {
      const { state } = each;
      const opened = { id: one.id, as: "helper" } as const;
      await run(settleTicket(db, opened, state, at(now)));
      return { ...one, state, changedAt: now };
    }
    case "Assign":
      await run(assignTicket(db, one.id, each.helper, roomy));
      return { ...one, helper: each.helper };
  }
}

/** Takes all the steps, a second apart. Gives the tickets as they should be. */
async function takeAll(db: Database, steps: readonly Step[]) {
  const kept: Kept[] = [];
  for (const [index, each] of steps.entries()) {
    const now = start + index * second;
    if (each._tag === "Open") {
      kept.push(await open(db, each, now));
      continue;
    }
    const one = kept[each.nth];
    if (one) kept[each.nth] = await take(db, one, each, now);
  }
  return kept;
}

async function expectRead(
  db: Database,
  { id, state, helper, changedAt, said }: Kept,
) {
  const { ticket } = await run(readTicket(db, { id, as: "helper" }, roomy));
  expect(ticket).toMatchObject({ state, helper, changedAt });
  expect(ticket.messages.map(({ message }) => message)).toEqual(said);
  expect(ticket.title).toBe(titleOf(said[0] ?? "", roomy));
}

const idsOf = (all: ReadonlyArray<{ readonly id: string }>) =>
  all.map(({ id }) => id);

/** Each list has the tickets that belong in it, the last changed first. */
async function expectListed(db: Database, kept: readonly Kept[]) {
  const newest = [...kept].sort((a, b) => b.changedAt - a.changedAt);
  for (const state of ["open", "answered", "closed"] as const) {
    for (const helper of [undefined, null, "hal"] as const) {
      const isListed = (one: Kept) =>
        one.state === state &&
        (helper === undefined || (one.helper?.id ?? null) === helper);
      expect(idsOf(await listAll(db, { state, helper }, roomy))).toEqual(
        idsOf(newest.filter(isListed)),
      );
    }
  }
  expect(idsOf(await listOwn(db, "ann", roomy))).toEqual(
    idsOf(newest.filter((one) => isOf(one, "ann"))),
  );
}

describe("the tickets of Support", () => {
  it("hold what each side wrote, and say whose turn it is", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 20 }), async (steps) => {
        const db = openDatabase();
        const kept = await takeAll(db, steps);
        for (const one of kept) await expectRead(db, one);
        await expectListed(db, kept);
      }),
      { numRuns: 60 },
    );
  });

  it("have an end, for everyone together, until time passes", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({ written, mostOpened: few, over: seconds, wait: seconds }),
        async ({ written, mostOpened, over, wait }) => {
          const db = openDatabase();
          const countedOver = Duration.seconds(over);
          const policy = {
            ...roomy,
            keptFor: tenYears,
            mostOpened,
            countedOver,
          };
          const open = (now: number) =>
            failureOf(openTicket(db, written, at(now, policy)));
          for (let nth = 0; nth < mostOpened; nth += 1) {
            expect(await open(start)).toBeNull();
          }
          const failure = await open(start + wait * second);
          const isFull = mostOpened === 0 || wait < over;
          expect(failure instanceof FeedbackFull).toBe(isFull);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("take only so much from who wrote them, until time passes", async () => {
    await fc.assert(
      fc.asyncProperty(few, seconds, seconds, async (more, over, wait) => {
        const db = openDatabase();
        // The message that opens it counts too.
        const mostWritten = more + 1;
        const countedOver = Duration.seconds(over);
        const policy = { ...roomy, mostWritten, countedOver };
        const id = await run(
          openTicket(db, { ...wrote, writer: ann }, at(start, policy)),
        );
        const opened = { id, as: "writer", writer: "ann" } as const;
        const said = { author: ann, message: "More" };
        const write = (now: number) =>
          failureOf(answerTicket(db, opened, said, at(now, policy)));
        for (let nth = 0; nth < more; nth += 1) {
          expect(await write(start)).toBeNull();
        }
        const failure = await write(start + wait * second);
        expect(failure instanceof TooFast).toBe(wait < over);
      }),
      { numRuns: 30 },
    );
  });

  it("are erased with all in them, some time after the last change", async () => {
    await fc.assert(
      fc.asyncProperty(
        seconds,
        seconds,
        seconds,
        async (kept, changed, wait) => {
          const db = openDatabase();
          const policy = { ...roomy, keptFor: Duration.seconds(kept) };
          const open = (now: number) =>
            run(openTicket(db, { ...wrote, writer: ann }, at(now, policy)));
          const id = await open(start);
          const changedAt = start + changed * second;
          const opened = { id, as: "helper" } as const;
          await run(settleTicket(db, opened, "open", at(changedAt)));
          await open(changedAt + wait * second);
          const failure = await failureOf(readTicket(db, opened, policy));
          expect(failure instanceof NoTicket).toBe(wait > kept);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("are shown a page at a time, the last ones first", async () => {
    await fc.assert(
      fc.asyncProperty(few, few, async (more, opened) => {
        const db = openDatabase();
        const policy = { ...roomy, mostShown: more + 1 };
        for (let nth = 0; nth < opened; nth += 1) {
          const one = { ...wrote, message: String(nth), writer: ann };
          await run(openTicket(db, one, at(start + nth * second)));
        }
        const shown = await listOwn(db, "ann", policy);
        const newest = Array.from({ length: opened }, (_, nth) => String(nth));
        expect(shown.map(({ title }) => title)).toEqual(
          newest.reverse().slice(0, policy.mostShown),
        );
      }),
      { numRuns: 30 },
    );
  });
});

it("has the first line of a ticket as its title, cut where it is long", async () => {
  const line = fc.string({ unit: "grapheme", maxLength: 200 });
  const longest = fc.integer({ min: 1, max: 100 });
  await fc.assert(
    fc.property(line, longest, (text, longestTitle) => {
      const title = titleOf(text, { longestTitle });
      const [line = ""] = text.trim().split("\n");
      expect(Array.from(title).length).toBeLessThanOrEqual(longestTitle);
      expect(line.trim().startsWith(title.replace(/…$/, ""))).toBe(true);
    }),
  );
});
