// @vitest-environment node
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { FeedbackStateType } from "@shikanime-studio/support-sdk/contract";
import {
  FeedbackApp,
  FeedbackFull,
} from "@shikanime-studio/support-sdk/feedback";
import { Cause, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { feedbacks } from "../../schema";
import { openDatabase } from "../database-fixture";
import {
  keepFeedback,
  keptFor,
  listFeedback,
  markFeedback,
  mostInADay,
  mostShown,
} from "./feedback";

const start = Date.UTC(2026, 0, 1);
const second = 1000;
const day = 24 * 60 * 60 * second;

const app = fc.constantFrom<SiteName>(...FeedbackApp.literals);
const message = fc
  .string({ minLength: 1, maxLength: 60, unit: "grapheme" })
  .filter((text) => text.trim() !== "")
  .map((text) => text.trim());
const replyEmail = fc.option(fc.emailAddress(), { nil: null });
const written = fc.record({ app, message, replyEmail });

describe("the feedback that Support keeps", () => {
  const step = fc.oneof(
    { weight: 3, arbitrary: fc.record({ _tag: fc.constant("Send"), written }) },
    {
      weight: 1,
      arbitrary: fc.record({
        _tag: fc.constant("Mark"),
        nth: fc.nat({ max: 10 }),
        state: fc.constantFrom<FeedbackStateType>("open", "done"),
      }),
    },
  );

  it("is what was sent, in the list that it was put in", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 1000 }), step), {
          maxLength: 15,
        }),
        async (steps) => {
          const db = openDatabase();
          let now = start;
          let kept: Array<{
            app: SiteName;
            message: string;
            replyEmail: string | null;
            sentAt: number;
            state: FeedbackStateType;
          }> = [];
          const both = async () => [
            ...(await listFeedback(db, "open")),
            ...(await listFeedback(db, "done")),
          ];
          for (const [seconds, each] of steps) {
            now += seconds * second;
            if ("written" in each) {
              await Effect.runPromise(
                keepFeedback(db, each.written, new Date(now)),
              );
              kept = [
                {
                  ...each.written,
                  sentAt: now,
                  state: "open",
                },
                ...kept,
              ];
            } else {
              const one = (await both())[each.nth];
              if (!one) continue;
              await markFeedback(db, one.id, each.state, new Date(now));
              kept = kept.map((it) =>
                it.sentAt === one.sentAt ? { ...it, state: each.state } : it,
              );
            }
          }
          for (const state of ["open", "done"] as const) {
            const found = await listFeedback(db, state);
            expect(found.map(({ id: _, ...rest }) => rest)).toEqual(
              kept.filter((it) => it.state === state),
            );
          }
        },
      ),
      { numRuns: 40 },
    );
  });

  it("has an end each day, for everyone together", async () => {
    await fc.assert(
      fc.asyncProperty(
        written,
        fc.integer({ min: 1, max: 2 * 24 * 60 * 60 }),
        async (written, wait) => {
          const db = openDatabase();
          await db.insert(feedbacks).values(
            Array.from({ length: mostInADay }, (_, at) => ({
              id: String(at),
              sentFrom: written.app,
              message: written.message,
              sentAt: new Date(start),
            })),
          );
          const later = new Date(start + wait * second);
          const exit = await Effect.runPromiseExit(
            keepFeedback(db, written, later),
          );
          expect(Exit.isFailure(exit)).toBe(wait * second < day);
          if (Exit.isFailure(exit)) {
            expect(Cause.squash(exit.cause)).toBeInstanceOf(FeedbackFull);
          }
        },
      ),
      { numRuns: 30 },
    );
  });

  it("is erased after a year, and shown a page at a time", async () => {
    await fc.assert(
      fc.asyncProperty(
        written,
        fc.integer({ min: 0, max: 2 * (keptFor / second) }),
        async (written, wait) => {
          const db = openDatabase();
          const later = new Date(start + wait * second);
          await Effect.runPromise(keepFeedback(db, written, new Date(start)));
          await Effect.runPromise(keepFeedback(db, written, later));
          expect(await listFeedback(db, "open")).toHaveLength(
            wait * second > keptFor ? 1 : 2,
          );
        },
      ),
      { numRuns: 30 },
    );
    const db = openDatabase();
    for (let at = 0; at <= mostShown; at += 1) {
      const message = String(at);
      const one = { app: "fade", message, replyEmail: null } as const;
      const sentAt = new Date(start + at * day);
      await Effect.runPromise(keepFeedback(db, one, sentAt));
    }
    const shown = await listFeedback(db, "open");
    expect(shown).toHaveLength(mostShown);
    expect(shown[0]?.message).toBe(String(mostShown));
  });
});
