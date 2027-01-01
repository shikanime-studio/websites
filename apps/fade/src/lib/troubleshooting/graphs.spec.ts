import type { Past, Running } from "./record";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  DurationMarks,
  durationPlace,
  framePaths,
  laneOf,
  Lanes,
  lastFrames,
  lastMinute,
  longestFrame,
  Minute,
  minutePaths,
  workAt,
} from "./graphs";

const now = 1e12;
const names = fc.constantFrom(
  ...["render", "load", "exif", "thumbnail", "export", "people"],
);
const past: fc.Arbitrary<Past> = fc
  .record({
    name: names,
    ago: fc.integer({ min: 0, max: Minute * 2 }),
    took: fc.integer({ min: 0, max: Minute * 2 }),
    ending: fc.constantFrom<Past["ending"]>("done", "failed", "stopped"),
  })
  .map(({ name, ago, took, ending }) => ({
    ...{ name, ending, until: now - ago, since: now - ago - took },
  }));
const running: fc.Arbitrary<Running> = fc.record({
  name: names,
  since: fc.integer({ min: 0, max: Minute * 2 }).map((ago) => now - ago),
});

/** The bars of a path, read back. */
const barsOf = (path: string) =>
  Array.from(
    path.matchAll(/M([^,]+),([^h]+)h([^v]+)v([^h]+)h[^z]+z/g),
    ([, ...numbers]) => {
      const [x = 0, y = 0, width = 0, height = 0] = numbers.map(Number);
      return { x, y, width, height };
    },
  );
const Slack = 1e-6;
const isInside = ({ x, y, width, height }: ReturnType<typeof barsOf>[0]) =>
  x >= -Slack &&
  y >= -Slack &&
  width > 0 &&
  height > 0 &&
  x + width <= 100 + Slack &&
  y + height <= 100 + Slack;

describe("the last minute", () => {
  it("has all that ran in it and nothing older", async () => {
    await fc.assert(
      fc.property(fc.array(past), fc.array(running), (over, still) => {
        const work = lastMinute(
          {
            past: over,
            running: new Map(still.map((one, id) => [String(id), one])),
          },
          now,
        );
        expect(work).toHaveLength(
          over.filter(({ until }) => until > now - Minute).length +
            still.length,
        );
      }),
    );
  });

  it("draws a bar inside of the graph for each, failed ones apart", async () => {
    await fc.assert(
      fc.property(fc.array(past), (over) => {
        const work = lastMinute({ past: over, running: new Map() }, now);
        const paths = minutePaths(work, now);
        const failed = work.filter(({ ending }) => ending === "failed");
        expect(barsOf(paths.failed)).toHaveLength(failed.length);
        expect(barsOf(paths.fine)).toHaveLength(work.length - failed.length);
        const bars = barsOf(paths.fine + paths.failed);
        expect(bars.every(isInside)).toBe(true);
      }),
    );
  });

  it("finds what is pointed at by its bar", async () => {
    await fc.assert(
      fc.property(past, (one) => {
        const [work] = lastMinute({ past: [one], running: new Map() }, now);
        fc.pre(work !== undefined);
        const { fine, failed } = minutePaths([work], now);
        const [bar] = barsOf(fine + failed);
        const place = {
          x: (bar!.x + bar!.width / 2) / 100,
          y: (bar!.y + bar!.height / 2) / 100,
        };
        expect(workAt([work], now, place)).toBe(work);
        const elsewhere = Lanes.findIndex((lane) => lane !== laneOf(one.name));
        const y = (elsewhere + 0.5) / Lanes.length;
        expect(workAt([work], now, { ...place, y })).toBeNull();
      }),
    );
  });
});

describe("the frames of the last drags", () => {
  const gaps = fc.array(fc.double({ min: 1, max: 5000, noNaN: true }), {
    maxLength: 120,
  });

  it("are the newest, in their order", async () => {
    await fc.assert(
      fc.property(
        fc.nat({ max: 200 }).map((most) => most + 1),
        fc.array(gaps, { maxLength: 5 }),
        (most, all) => {
          const drags = all.map((gaps) => ({
            ...{ gaps, frames: gaps.length, lasted: 0, longest: 0 },
          }));
          expect(lastFrames(drags, { gaps: most })).toEqual(
            all.flat().slice(-most),
          );
        },
      ),
    );
  });

  it("have a bar each, and are slow where it is over the limit", async () => {
    await fc.assert(
      fc.property(
        gaps,
        fc.integer({ min: 1, max: 60 }),
        (frames, fewestFrames) => {
          const paths = framePaths(frames, { fewestFrames });
          const [fine, slow] = [barsOf(paths.fine), barsOf(paths.slow)];
          expect([...fine, ...slow].every(isInside)).toBe(true);
          expect(fine).toHaveLength(
            frames.filter((took) => took <= longestFrame({ fewestFrames }))
              .length,
          );
          expect(slow).toHaveLength(frames.length - fine.length);
          for (const { y } of fine)
            expect(y).toBeGreaterThanOrEqual(50 - Slack);
          for (const { y } of slow) expect(y).toBeLessThan(50 + Slack);
        },
      ),
    );
  });
});

it("places longer times further to the right, and marks on the scale", async () => {
  const time = fc.double({ min: 0, max: 1e6, noNaN: true });
  await fc.assert(
    fc.property(time, time, (a, b) => {
      const [short, long] = [Math.min(a, b), Math.max(a, b)];
      expect(durationPlace(short)).toBeLessThanOrEqual(durationPlace(long));
      expect(durationPlace(short)).toBeGreaterThanOrEqual(0);
      expect(durationPlace(long)).toBeLessThanOrEqual(1);
    }),
  );
  const places = DurationMarks.map(durationPlace);
  expect(new Set(places).size).toBe(DurationMarks.length);
});
