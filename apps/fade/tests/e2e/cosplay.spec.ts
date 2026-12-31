import type { Page } from "@playwright/test";
import type { Flaw } from "../testings/drawn-cosplay";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import {
  Behind,
  drawnCrowd,
  drawnWigs,
  Lace,
  LooseStrand,
  WigShine,
} from "../testings/drawn-cosplay";
import { DrawnFaces, DrawnSize } from "../testings/drawn-face";
import {
  addStep,
  colorsAt,
  openFolder,
  openPlugins,
  settled,
  versions,
} from "../testings/folder";

/** What photographers of cosplay fix: wigs, the light, and who walks by. */

// The models that find people take a while on a slow machine.
test.describe.configure({ timeout: 240_000 });

type Place = readonly [x: number, y: number];
const ofAll = (places: readonly Place[]) =>
  DrawnFaces.flatMap((face) =>
    places.map(([x, y]): Place => [
      (face.x + x) / DrawnSize.width,
      (face.y + y) / DrawnSize.height,
    ]),
  );

const row = Array.from({ length: 41 }, (_, i) => i - 20);
const Places = {
  /** Down across the light on the crown. */
  shine: ofAll(row.map((y) => [WigShine.x, WigShine.y + y])),
  /** Down across where a strand ends. */
  strand: ofAll(row.map((y) => [LooseStrand.x + 8, LooseStrand.y + y / 2])),
  lace: ofAll(row.map((x) => [x, Lace.y])),
  mouth: ofAll([
    [-20, 126],
    [20, 126],
  ]),
  clothes: ofAll([
    [-100, 420],
    [100, 420],
  ]),
};
type Part = keyof typeof Places;

const lightOf = ([red, green, blue]: Color) => (red + green + blue) / 3;

/** The lightest and the darkest of what is at the places of a part. */
async function rangeOf(page: Page, name: string, part: Part) {
  await settled(page, name);
  const lights = (await colorsAt(page, name, Places[part])).map(lightOf);
  return { least: Math.min(...lights), most: Math.max(...lights) };
}

async function openWigs(page: Page, flaw: Flaw) {
  const file = await drawnWigs(page, flaw);
  await openFolder(page, [file], "effects");
  return file.name;
}

/** What fixes each flaw, and how much of it is left at the most. */
const Fixes = [
  { change: "Fix wig shine", part: "shine", flaw: "shine", left: 0.85 },
  {
    change: "Remove loose strands",
    part: "strand",
    flaw: "strands",
    left: 0.6,
  },
  { change: "Blend the hairline", part: "lace", flaw: "lace", left: 0.6 },
] as const;

for (const { change, part, flaw, left } of Fixes) {
  test(`${change}: there is less of it, and the rest stays`, async ({
    page,
  }) => {
    const name = await openWigs(page, flaw);
    const spread = async () => {
      const { least, most } = await rangeOf(page, name, part);
      return most - least;
    };
    const before = await spread();
    expect(before).toBeGreaterThan(15);
    const placesOfOthers = [...Places.mouth, ...Places.clothes];
    const kept = await colorsAt(page, name, placesOfOthers);
    await addStep(page, change);
    await expect.poll(spread, { timeout: 120_000 }).toBeLessThan(before * left);
    const now = await colorsAt(page, name, placesOfOthers);
    const moved = now.flatMap((color, i) =>
      color.map((value, channel) => Math.abs(value - kept[i]![channel]!)),
    );
    expect(Math.max(...moved)).toBeLessThan(6);
  });
}

test("a lamp lights who is closer to it more, and the scene gets darker", async ({
  page,
}) => {
  const name = await openWigs(page, "lace");
  const lights = async () => {
    await settled(page, name);
    const all = (await colorsAt(page, name, Places.clothes)).map(lightOf);
    return { near: all[0]! + all[1]!, far: all[2]! + all[3]! };
  };
  const before = await lights();
  expect(Math.abs(before.near - before.far)).toBeLessThan(4);
  await addStep(page, "Relight the scene");
  await expect
    .poll(
      async () => {
        const { near, far } = await lights();
        return near - far;
      },
      { timeout: 120_000 },
    )
    .toBeGreaterThan(4);
  expect((await lights()).far).toBeLessThan(before.far);
});

test("who stands in the background is gone with one press, and back with one", async ({
  page,
}) => {
  const file = await drawnCrowd(page);
  await openFolder(page, [file], "frame");
  await settled(page, file.name);
  /** From the middle of the small one, in what they are drawn from. */
  const small = (x: number, y: number): Place => [
    Behind.left + ((x + 270) / DrawnSize.width) * Behind.scale,
    Behind.top + (y / DrawnSize.height) * Behind.scale,
  ];
  const them = [
    ...[90, 300, 400].map((y) => small(0, y)),
    ...[560, 700, 800].flatMap((y) => [small(-40, y), small(40, y)]),
  ];
  const wall = them.map(([, y]): Place => [0.99, y]);
  const front: readonly Place[] = [0.13, 0.35, 0.45].map((y) => [
    330 / DrawnSize.width,
    y,
  ]);
  /** How far it is at the most from what is behind them. */
  const seen = async () => {
    await settled(page, file.name);
    const [there, behind] = [
      await colorsAt(page, file.name, them),
      await colorsAt(page, file.name, wall),
    ];
    return Math.max(
      ...there.flatMap((color, i) =>
        color.map((value, channel) => Math.abs(value - behind[i]![channel]!)),
      ),
    );
  };
  expect(await seen()).toBeGreaterThan(60);
  const kept = await colorsAt(page, file.name, front);

  await page.getByRole("button", { name: "Heal spots" }).click();
  const remove = page.getByRole("button", {
    name: "Remove people in the background",
  });
  await remove.click();
  await expect(page.getByText("1 person removed")).toBeVisible({
    timeout: 120_000,
  });
  await expect.poll(seen).toBeLessThan(16);
  expect(await colorsAt(page, file.name, front)).toEqual(kept);

  await test.step("again finds nobody else", async () => {
    await remove.click();
    await expect(
      page.getByText("No other people found in the background"),
    ).toBeVisible();
  });
  await test.step("one step back brings them back", async () => {
    await versions(page)
      .getByRole("button", { name: "Original", exact: true })
      .click();
    await expect.poll(seen).toBeGreaterThan(60);
  });
});

test("the tag Cosplay leaves the modules for it", async ({ page }) => {
  const file = await drawnWigs(page, "lace");
  await openFolder(page, [file]);
  await openPlugins(page);
  const modules = page.getByRole("list", { name: "Modules" });
  await expect(modules.getByRole("listitem", { name: "Grain" })).toBeVisible();
  await page.getByRole("button", { name: "Cosplay", exact: true }).click();
  for (const name of ["Wig", "Relight", "Power glow", "Light rays"]) {
    await expect(
      modules.getByRole("listitem", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(modules.getByRole("listitem", { name: "Grain" })).toBeHidden();
});
