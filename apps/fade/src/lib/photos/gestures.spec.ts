import type { OnPage } from "./gestures";
import type { Point } from "./zoom";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  dragOf,
  hasSlipped,
  isOnPhoto,
  keyOf,
  swipeOf,
  wheelOf,
} from "./gestures";

const length = fc.integer({ min: -2000, max: 2000 });
const point: fc.Arbitrary<Point> = fc.record({ x: length, y: length });
const onPage: fc.Arbitrary<OnPage> = fc.record({
  clientX: length,
  clientY: length,
});
const drags = fc.boolean();
const moved = ({ x, y }: Point, by: Point) => ({ x: x + by.x, y: y + by.y });

describe("dragging", () => {
  it("moves the photo by as much as every pointer moves", async () => {
    await fc.assert(
      fc.property(
        fc.array(point, { minLength: 1, maxLength: 3 }),
        ...([point, drags] as const),
        (before, by, drag) => {
          const [pan, pinch] = dragOf(
            ...([drag, before] as const),
            before.map((one) => moved(one, by)),
          );
          expect(pan).toEqual({
            ...{ _tag: "move", isWholeFree: drag },
            ...moved({ x: 0, y: 0 }, by),
          });
          if (pinch) expect(pinch).toMatchObject({ factor: 1 });
        },
      ),
    );
  });

  it("only moves with one pointer, and does nothing with none", async () => {
    await fc.assert(
      fc.property(drags, point, point, (drag, from, to) => {
        expect(dragOf(drag, [from], [to])).toHaveLength(1);
        expect(dragOf(drag, [], [to])).toEqual([]);
      }),
    );
  });

  it("zooms back when a pinch goes back", async () => {
    const pair = fc
      .tuple(point, point)
      .filter(([a, b]) => a.x !== b.x || a.y !== b.y);
    await fc.assert(
      fc.property(drags, pair, pair, (drag, before, after) => {
        const factors = [
          ...dragOf(drag, before, after),
          ...dragOf(drag, after, before),
        ].flatMap((action) => (action._tag === "by" ? [action.factor] : []));
        expect(factors).toHaveLength(2);
        expect(factors[0]! * factors[1]!).toBeCloseTo(1, 6);
      }),
    );
  });
});

describe("a finger that sweeps", () => {
  it("asks for the other photo when it goes the other way", async () => {
    const other = { next: "previous", previous: "next" } as const;
    await fc.assert(
      fc.property(onPage, onPage, (from, to) => {
        const asked = swipeOf(from, to);
        expect(swipeOf(to, from)).toBe(asked && other[asked]);
        if (asked) expect(asked === "next").toBe(to.clientX < from.clientX);
      }),
    );
  });

  it("turns nothing by going more down than across", async () => {
    await fc.assert(
      fc.property(onPage, length, length, (from, across, down) => {
        fc.pre(Math.abs(down) >= Math.abs(across));
        const to = {
          clientX: from.clientX + across,
          clientY: from.clientY + down,
        };
        expect(swipeOf(from, to)).toBeNull();
      }),
    );
  });
});

it("a click may slip a little, and as much back", async () => {
  await fc.assert(
    fc.property(onPage, onPage, (from, to) => {
      expect(hasSlipped(from, from)).toBe(false);
      expect(hasSlipped(from, to)).toBe(hasSlipped(to, from));
      // Whatever turns a photo is no click.
      if (swipeOf(from, to)) expect(hasSlipped(from, to)).toBe(true);
    }),
  );
});

it("a place is on the photo between its corners", async () => {
  const fraction = fc.double({ min: 0, max: 1, noNaN: true });
  await fc.assert(
    fc.property(
      fraction,
      fraction,
      fc.double({ min: 0.01, max: 9, noNaN: true }),
      (x, y, beyond) => {
        expect(isOnPhoto({ x, y })).toBe(true);
        expect(isOnPhoto({ x: -beyond, y })).toBe(false);
        expect(isOnPhoto({ x, y: 1 + beyond })).toBe(false);
      },
    ),
  );
});

it("the wheel moves the photo, and zooms with a key held", async () => {
  await fc.assert(
    fc.property(
      length,
      length,
      point,
      fc.constantFrom("ctrlKey", "metaKey"),
      (deltaX, deltaY, at, held) => {
        const wheel = {
          deltaX,
          deltaY,
          deltaMode: WheelEvent.DOM_DELTA_PIXEL,
          ctrlKey: false,
          metaKey: false,
        };
        expect(wheelOf(wheel, at)._tag).toBe("pan");
        const zoom = wheelOf({ ...wheel, [held]: true }, at);
        expect(zoom).toMatchObject({ _tag: "by", at });
        // Up is closer.
        if (zoom._tag === "by") {
          expect(Math.sign(Math.log(zoom.factor))).toBeCloseTo(
            -Math.sign(deltaY),
          );
        }
      },
    ),
  );
});

it("only the arrows move the photo, there and back", async () => {
  const size = fc.record({
    clientWidth: fc.nat(3000),
    clientHeight: fc.nat(3000),
  });
  await fc.assert(
    fc.property(size, fc.string(), (stage, key) => {
      const pans = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].map(
        (arrow) => keyOf(arrow, stage),
      );
      const sum = pans.reduce(
        (all, pan) => (pan?._tag === "pan" ? moved(all, pan) : all),
        { x: 0, y: 0 },
      );
      expect(pans).not.toContain(null);
      expect(sum).toEqual({ x: 0, y: 0 });
      if (!key.startsWith("Arrow")) expect(keyOf(key, stage)).toBeNull();
    }),
  );
});
