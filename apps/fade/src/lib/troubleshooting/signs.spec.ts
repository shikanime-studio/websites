import type { RecordOfFade } from "./record";
import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { troubles } from "../../testings/trouble";
import { emptyRecord } from "./record";
import { kindOf, signsOf } from "./signs";
import { uncaught } from "./trouble";

const time = fc.integer({ min: 0, max: 1e12 });
const policy = usual.page.record;
/** A page that was just loaded, for what goes by the clock. */
const at = (now: number) => ({ now, loaded: 0, restarted: 0 });
/** Of the pages: what a server logs is not on the device. */
const sources = import.meta.glob<string>(
  ["../**/*.ts", "!../**/*.spec.ts", "!../**/*-fixture.ts", "!../**/server.ts"],
  { query: "?raw", import: "default", eager: true },
);
const Logged = /logError\(\s*"([^"]+?):?"/g;

describe("what is wrong", () => {
  it("is nothing before anything happened", async () => {
    await fc.assert(
      fc.property(time, (now) => {
        expect(signsOf(emptyRecord, at(now), policy)).toEqual([]);
      }),
    );
  });

  it("has each kind of trouble once, with all its times", async () => {
    await fc.assert(
      fc.property(fc.array(troubles), time, (all, now) => {
        const signs = signsOf(
          { ...emptyRecord, troubles: all },
          at(now),
          policy,
        );
        const kinds = signs.map(({ kind }) => kind);
        expect(new Set(kinds)).toEqual(new Set(all.map(kindOf)));
        expect(kinds).toHaveLength(new Set(kinds).size);
        for (const sign of signs) {
          const same = all.filter((one) => kindOf(one) === sign.kind);
          expect(sign).toMatchObject({
            at: Math.max(...same.map(({ at }) => at)),
            times: same.reduce((sum, { times }) => sum + times, 0),
          });
        }
      }),
    );
  });

  it("is over once the page is loaded again, or the engine for a photo", async () => {
    await fc.assert(
      fc.property(
        fc.array(troubles),
        fc.record({ now: time, loaded: time, restarted: time }),
        (all, times) => {
          const signs = signsOf(
            { ...emptyRecord, troubles: all },
            times,
            policy,
          );
          const isOver = all.every(
            (one) =>
              one.at < times.loaded ||
              (kindOf(one) === "draw" && one.at < times.restarted),
          );
          expect(signs.length === 0).toBe(isOver);
        },
      ),
    );
  });

  it("is an engine that is at one thing for too long, and no other work", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("render", "load", "find", "upload"),
        time,
        fc.integer({ min: 1, max: 60_000 }),
        fc.nat({ max: 120_000 }),
        (name, since, patience, lasted) => {
          const running = new Map([["1", { name, since }]]);
          const signs = signsOf(
            { ...emptyRecord, running },
            at(since + lasted),
            { ...policy, stuckAfter: Duration.millis(patience) },
          );
          const isEngine = name === "render" || name === "load";
          expect(signs).toEqual(
            isEngine && lasted >= patience ? [{ kind: "stuck", since }] : [],
          );
        },
      ),
    );
  });

  it("is a slow drag, until the next ones are smooth", async () => {
    const drag = (framesPerSecond: number) => ({
      ...{ frames: framesPerSecond, lasted: 1000, longest: 1000, gaps: [] },
    });
    const slow = fc.integer({ min: 1, max: policy.fewestFrames - 1 }).map(drag);
    const smooth = fc.integer({ min: policy.fewestFrames, max: 120 }).map(drag);
    const said = (drags: RecordOfFade["drags"]) =>
      signsOf({ ...emptyRecord, drags }, at(0), policy);
    await fc.assert(
      fc.property(
        fc.array(slow, { minLength: 3, maxLength: 9 }),
        fc.array(smooth, { minLength: 3, maxLength: 9 }),
        (before, after) => {
          expect(said(before)).toEqual([{ kind: "slow" }]);
          expect(said([...before, ...after])).toEqual([]);
        },
      ),
    );
  });
});

describe("the kind of a trouble", () => {
  it("is known for everything that Fade logs as an error", () => {
    const logged = Object.values(sources).flatMap((source) =>
      Array.from(source.matchAll(Logged), ([, text]) => text!),
    );
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.filter((text) => kindOf({ text }) === "unexpected")).toEqual(
      [],
    );
  });

  it("is unexpected for what nobody caught", async () => {
    await fc.assert(
      fc.property(fc.string(), time, (said, at) => {
        expect(kindOf(uncaught(new Error(said), at))).toBe("unexpected");
      }),
    );
  });
});
