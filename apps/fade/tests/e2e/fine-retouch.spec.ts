import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { DrawnFaces, DrawnSize } from "../testings/drawn-face";
import {
  Crease,
  drawnFlaws,
  Moire,
  NeckLine,
  RedPupil,
  WallCrease,
} from "../testings/drawn-flaws";
import { addStep, colorsAt, openFolder, settled } from "../testings/folder";

/** What a fine retouch takes out of drawn people, each with one press. */

// The models that find people take a while on a slow machine.
test.describe.configure({ timeout: 240_000 });

type Place = readonly [x: number, y: number];
const ofBoth = (places: readonly Place[]) =>
  DrawnFaces.flatMap((face) =>
    places.map(([x, y]): Place => [
      (face.x + x) / DrawnSize.width,
      (face.y + y) / DrawnSize.height,
    ]),
  );

const row = Array.from({ length: 31 }, (_, i) => i * 2 - 30);
const Places = {
  eyes: ofBoth([
    [-RedPupil.x, RedPupil.y],
    [RedPupil.x, RedPupil.y],
  ]),
  neck: ofBoth(row.map((y) => [NeckLine.x, NeckLine.y + y / 3])),
  clothes: ofBoth(row.map((x) => [Crease.x + x, Crease.y])),
  moire: ofBoth(row.map((x) => [Moire.x + x, Moire.y])),
  wall: ofBoth(row.map((x) => [WallCrease.x + x, WallCrease.y])),
};
type Part = keyof typeof Places;

const lightOf = ([red, green, blue]: Color) => (red + green + blue) / 3;
const spreadOf = (values: readonly number[]) =>
  Math.max(...values) - Math.min(...values);

/** How much of a flaw there is: what differs along a line across it. */
const Flaws: Record<Part, (colors: readonly Color[]) => number> = {
  eyes: (colors) =>
    Math.max(...colors.map(([red, green, blue]) => red - (green + blue) / 2)),
  neck: (colors) => spreadOf(colors.map(lightOf)),
  clothes: (colors) => spreadOf(colors.map(lightOf)),
  moire: (colors) => spreadOf(colors.map(([red, green]) => red - green)),
  wall: (colors) => spreadOf(colors.map(lightOf)),
};

/** What each press takes out, and how much of it is left at the most. */
const Fixes: ReadonlyArray<{
  readonly press: string;
  readonly left: Partial<Record<Part, number>>;
}> = [
  { press: "Remove red eyes", left: { eyes: 0.2 } },
  { press: "Soften neck lines", left: { neck: 0.7 } },
  {
    press: "Soften creases in clothes",
    left: { clothes: 0.7, moire: 0.7 },
  },
  { press: "Soften creases in the backdrop", left: { wall: 0.5 } },
];

const PartsOf = ["eyes", "neck", "clothes", "moire", "wall"] as const;

for (const { press, left } of Fixes) {
  test(`${press}: there is less of it, and the rest stays`, async ({
    page,
  }) => {
    const file = await drawnFlaws(page);
    await openFolder(page, [file], "effects");
    const look = async (part: Part) => {
      await settled(page, file.name);
      return colorsAt(page, file.name, Places[part]);
    };
    const before = new Map<Part, readonly Color[]>();
    for (const part of PartsOf) before.set(part, await look(part));
    await addStep(page, press);
    // What changes comes first: then the step is drawn for the others.
    const isFixed = (part: Part) => left[part] !== undefined;
    const others = PartsOf.filter((part) => !isFixed(part));
    for (const part of [...PartsOf.filter(isFixed), ...others]) {
      const was = before.get(part) ?? [];
      const most = left[part];
      if (most === undefined) {
        const now = await look(part);
        const moved = now.flatMap((color, i) =>
          color.map((value, channel) => Math.abs(value - was[i]![channel]!)),
        );
        expect(Math.max(...moved), part).toBeLessThan(6);
        continue;
      }
      await expect
        .poll(async () => Flaws[part](await look(part)) / Flaws[part](was), {
          timeout: 120_000,
          message: part,
        })
        .toBeLessThan(most);
    }
  });
}
