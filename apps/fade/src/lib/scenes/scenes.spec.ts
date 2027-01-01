import type { Layers } from "../shoot/likeness";
import type { Marks, SceneLimits, Shot } from "./scenes";
import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyTiles, drawPicture } from "../../testings/picture";
import { layersOf, lookOf } from "../shoot/likeness";
import {
  inCommon,
  joinBefore,
  renameScene,
  scenesOf,
  sectionsOf,
  startAt,
} from "./scenes";

const Minute = 60_000;
const limits: SceneLimits = {
  never: Duration.minutes(1),
  unseen: Duration.minutes(8),
  always: Duration.minutes(25),
  alike: 0.5,
  color: 0.12,
  brightness: 0.25,
};

const shotAt = (at: number, index: number, look?: Layers): Shot => ({
  key: `${index}`,
  mark: `mark ${index}`,
  at,
  look: () => look,
});
const shoot = fc
  .array(fc.integer({ min: 0, max: 600 * Minute }), {
    minLength: 1,
    maxLength: 30,
  })
  .map((times) => times.map((at, index) => shotAt(at, index)));

const marksOf = (shots: readonly Shot[]) =>
  fc.dictionary(
    fc.constantFrom(...shots.map(({ mark }) => mark)),
    fc.record(
      { starts: fc.boolean(), name: fc.constantFrom("Roof", "Stairs") },
      { requiredKeys: [] },
    ),
  );
const markedShoot = shoot.chain((shots) =>
  fc.tuple(fc.constant(shots), marksOf(shots)),
);

const keysOf = (shots: readonly Shot[]) => shots.map(({ key }) => key);
const scenes = (shots: readonly Shot[], marks: Marks = {}) =>
  scenesOf(shots, marks, limits);

describe("the scenes of a shoot", () => {
  it("have every photo once, in the order they were taken", async () => {
    await fc.assert(
      fc.property(markedShoot, ([shots, marks]) => {
        const found = scenes(shots, marks);
        const all = found.flatMap((scene) => scene.shots);
        expect(keysOf(all).sort()).toEqual(keysOf(shots).sort());
        const times = all.map(({ at }) => at);
        expect(times).toEqual([...times].sort((a, b) => a - b));
        expect(found.map(({ number }) => number)).toEqual(
          found.map((_, index) => index + 1),
        );
      }),
    );
  });

  it("are the same whatever the order of the files", async () => {
    await fc.assert(
      fc.property(markedShoot, ([shots, marks]) => {
        const turned = scenes([...shots].reverse(), marks);
        expect(turned.map((scene) => keysOf(scene.shots))).toEqual(
          scenes(shots, marks).map((scene) => keysOf(scene.shots)),
        );
      }),
    );
  });

  it("end only at a pause, if nobody looked at the photos", async () => {
    await fc.assert(
      fc.property(shoot, (shots) => {
        const unseen = Duration.toMillis(limits.unseen);
        const found = scenes(shots);
        for (const scene of found) {
          scene.shots.slice(1).forEach(({ at }, i) => {
            expect(at - scene.shots[i]!.at).toBeLessThanOrEqual(unseen);
          });
        }
        found.slice(1).forEach(({ shots: [first] }, i) => {
          const last = found[i]!.shots.at(-1)!;
          expect(first!.at - last.at).toBeGreaterThan(unseen);
        });
      }),
    );
  });

  it("end after a shorter pause where the place is another one", async () => {
    const lit = fc.integer({ min: 90, max: 200 });
    const pause = fc.integer({ min: 2, max: 24 });
    const wall = (color: readonly [number, number, number]) =>
      layersOf(lookOf(drawPicture(64, 48, () => color)));
    await fc.assert(
      fc.property(lit, pause, (light, minutes) => {
        const [red, blue] = [wall([light, 20, 20]), wall([20, 20, light])];
        const after = (look: Layers) =>
          scenes([shotAt(0, 0, red), shotAt(minutes * Minute, 1, look)]).length;
        expect(after(blue)).toBe(2);
        expect(after(red)).toBe(1);
      }),
    );
  });

  it("start and go on where someone says so", async () => {
    await fc.assert(
      fc.property(markedShoot, fc.nat(), ([shots, marks], nth) => {
        const shot = shots[nth % shots.length]!;
        const started = scenes(shots, startAt(marks, shot));
        const scene = started.find(({ shots: [first] }) => first === shot);
        expect(scene).toBeDefined();
        const joined = scenes(shots, joinBefore(startAt(marks, shot), scene!));
        // There is nothing before the first one.
        const isFirst = scene!.number === 1;
        expect(joined.length).toBe(started.length - (isFirst ? 0 : 1));
      }),
    );
  });

  it("are called what someone called them last, and nothing else is", async () => {
    await fc.assert(
      fc.property(
        markedShoot,
        fc.nat(),
        fc.string(),
        ([shots, marks], nth, name) => {
          const before = scenes(shots, marks);
          const scene = before[nth % before.length]!;
          const after = scenes(shots, renameScene(marks, scene, name));
          expect(after.map((one) => one.name)).toEqual(
            before.map((one) =>
              one === scene ? name.trim() || undefined : one.name,
            ),
          );
        },
      ),
    );
  });
});

describe("how much two photos have in common", () => {
  const layers = (
    tiles: (x: number, y: number) => readonly [number, number, number],
  ) => layersOf(lookOf(drawPicture(64, 64, (x, y) => tiles(x / 64, y / 64))));

  it("is all of it for the same one, and the same both ways", async () => {
    await fc.assert(
      fc.property(anyTiles, anyTiles, (one, other) => {
        const [a, b] = [layers(one), layers(other)];
        expect(inCommon(a, a, limits)).toBe(1);
        expect(inCommon(a, b, limits)).toBe(inCommon(b, a, limits));
      }),
      { numRuns: 30 },
    );
  });
});

describe("the sections of a list", () => {
  it("say where the photos of each scene are", async () => {
    await fc.assert(
      fc.property(shoot, (shots) => {
        const found = scenes(shots);
        const ofKey = new Map(
          found.flatMap((scene) =>
            scene.shots.map(({ key }) => [key, scene] as const),
          ),
        );
        const keys = found.flatMap((scene) => keysOf(scene.shots));
        const sections = sectionsOf(keys, ofKey);
        expect(sections.map(({ scene }) => scene)).toEqual(found);
        for (const { scene, first, count } of sections)
          expect(keys.slice(first, first + count)).toEqual(keysOf(scene.shots));
      }),
    );
  });
});
