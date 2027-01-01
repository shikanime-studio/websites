import type { Locator, Page } from "@playwright/test";
import type { RenderPlugin } from "@shikanime-studio/images";
import type { Color, Workspace } from "../testings/folder";
import { expect, test } from "@playwright/test";
import {
  paramValues,
  pictureControlOf,
  slidersOf,
} from "@shikanime-studio/images";
import { isUsable } from "../../src/lib/edits/grading-points";
import { plugins } from "../../src/lib/plugins/plugins";
import { modulesOf, Workspaces } from "../../src/lib/workspace/workspaces";
import { colorChart, grayRamp, turnedChart } from "../testings/chart";
import { drawnBodies } from "../testings/drawn-body";
import { drawnPeople } from "../testings/drawn-face";
import {
  chooseFile,
  colorsAt,
  enter,
  openFolder,
  picture,
  press,
  settled,
  slider,
  versions,
} from "../testings/folder";
import { lensRaf } from "../testings/raf";

/**
 * Every slider of every rendering module, by the list that Fade itself draws
 * with: one that is added is tested, and one that is not on screen fails.
 */

const ToolsOfAny = /tools$/;

/** What has to be set before a slider has something to change. */
const Needs: Readonly<Record<string, string>> = {
  "Shadows hue": "Shadows amount",
  "Midtones hue": "Midtones amount",
  "Highlights hue": "Highlights amount",
  "Lift hue": "Lift amount",
  "Gamma hue": "Gamma amount",
  "Gain hue": "Gain amount",
  "Offset hue": "Offset amount",
  "Vignette size": "Vignette",
  "Vignette softness": "Vignette",
  Radius: "Sharpening",
  "Edges only": "Sharpening",
  "From brightness": "Length",
  "To brightness": "Length",
  Vertical: "Length",
  "Blotch size": "Smoothing",
  "Makeup hue": "Makeup",
  "New hue": "Recolor",
  "New richness": "Recolor",
  Richness: "Makeup",
  Depth: "Makeup",
  "Strand thickness": "Fewer loose strands",
  "Shine width": "Less wig shine",
  "Color in the shine": "Less wig shine",
  "Lamp across": "Lamp",
  "Lamp down": "Lamp",
  "Behind or in front": "Lamp",
  "How far it reaches": "Lamp",
  "Lamp hue": "Lamp",
  "Lamp richness": "Lamp",
  "Backdrop hue": "New backdrop",
  "Backdrop richness": "New backdrop",
  "Backdrop brightness": "New backdrop",
  "Backdrop light": "New backdrop",
  "Darker below": "New backdrop",
  "Keep what stands out": "New backdrop",
  // At its smallest, a photo has no room to one of the sides.
  "Photo across": "Photo size",
  "Photo down": "Photo size",
  "Grain size": "Grain",
  "Grain roughness": "Grain",
  "Curve strength": "Curve midtones",
  "Brightness curve strength": "Brightness curve midtones",
  "Red curve strength": "Red curve midtones",
  "Green curve strength": "Green curve midtones",
  "Blue curve strength": "Blue curve midtones",
};

/** A double click on a slider puts it back. On its name, it can rename it. */
const reset = (tools: Locator, label: string) =>
  tools.getByRole("slider", { name: label, exact: true }).dblclick();

/** What a version says. One noted together with others is only counted. */
const noted = (label: string) => new RegExp(`${label}|\\d+ changes`);

/** Put back, a slider takes the step along that was made for it. */
const undone = (label: string) => new RegExp(`^Remove |${noted(label).source}`);

async function moves(page: Page, file: string, plugin: RenderPlugin) {
  const tools = page.getByRole("group", { name: ToolsOfAny });
  const usual = paramValues(plugin, {});
  // A wheel that people add has no sliders until then.
  const specs = slidersOf(plugin)
    .filter(([param]) => isUsable(plugin, param, usual))
    .map(([, spec]) => spec);
  const groups = new Set(specs.map(({ group }) => group));
  /** How the photo looks with only one slider moved, by its name. */
  const looks = new Map<string, string>();
  for (const group of groups) {
    if (groups.size > 1) {
      await tools
        .getByRole("radiogroup", { name: `${plugin.label} group` })
        .getByRole("radio", { name: group!, exact: true })
        .click();
    }
    if (specs.some((spec) => spec.group === group && spec.place === "folded")) {
      const folded = tools
        .getByRole("button", { name: "More settings", exact: true })
        .and(page.locator("[aria-expanded=false]"));
      // Entering a group of tools unfolds all that is in it.
      if ((await folded.count()) > 0) await folded.click();
    }
    const pictured = pictureControlOf(plugin);
    if (pictured && pictured.group === group) {
      const before = await picture(page, file);
      // Until the chosen photo has loaded, its place has only a color.
      const colored = looks.get(plugin.params[pictured.amount]!.label);
      expect(colored).toBeDefined();
      // Behind nobody, the photo itself would look as it did before.
      await chooseFile(page, "Choose a photo", turnedChart);
      await expect
        .poll(async () => [before, colored].includes(await picture(page, file)))
        .toBe(false);
      await settled(page, file);
    }
    for (const { label, default: usual } of specs.filter(
      (spec) => spec.group === group,
    )) {
      await test.step(label, async () => {
        const need = Needs[label];
        const plain = await picture(page, file);
        if (need) {
          await press(page, need, "End");
          await expect.poll(() => picture(page, file)).not.toBe(plain);
        }
        const before = need ? await settled(page, file) : plain;
        if (need) looks.set(need, before);

        const thumb = slider(page, label);
        await expect(thumb).toHaveAttribute("aria-valuenow", String(usual));
        // Once around the hues is where it began, so this goes a third.
        if (label.endsWith(" hue") && need) {
          await press(page, label, "ArrowRight", 33);
        } else {
          // A curve ends at white already, and can only come down there.
          const isAtMost =
            (await thumb.getAttribute("aria-valuemax")) === String(usual) ||
            /curve whites$/i.test(label);
          await press(page, label, isAtMost ? "Home" : "End");
        }
        await expect.poll(() => picture(page, file)).not.toBe(before);
        await expect(versions(page).first()).toContainText(noted(label));

        await reset(tools, label);
        await expect(thumb).toHaveAttribute("aria-valuenow", String(usual));
        await expect.poll(() => picture(page, file)).toBe(before);
        if (need) {
          await reset(tools, need);
          await expect.poll(() => picture(page, file)).toBe(plain);
          // Moved again before this is noted, nothing would have changed.
          await expect(versions(page).first()).toContainText(undone(need));
          // An older version can say the same, so the pause is waited for too.
          await page.waitForTimeout(700);
        }
      });
    }
  }
}

const Called: Readonly<Partial<Record<string, Workspace>>> = {
  ...{ frame: "Crop", color: "Color", people: "People" },
  ...{ retouch: "Repair", effects: "Effects" },
};
const groupOf = (id: string): Workspace => Called[id] ?? "Effects";

for (const workspace of Workspaces) {
  for (const plugin of modulesOf(workspace, plugins)) {
    // The crop has a tool of its own, tested in crop.spec.ts.
    if (plugin.kind === "frame") continue;
    test(`${plugin.label}: each slider changes the photo, and goes back`, async ({
      page,
    }) => {
      const count = slidersOf(plugin).length;
      test.setTimeout(180_000 + count * 10_000);
      // Only a RAF says what its lens does, and only people have a shape.
      const file =
        plugin.kind === "lens"
          ? lensRaf()
          : plugin.kind === "shape"
            ? await (plugin.of === "faces" ? drawnPeople : drawnBodies)(page)
            : colorChart;
      await openFolder(page, [file]);
      await enter(page, groupOf(workspace));
      await moves(page, file.name, plugin);
    });
  }
}

/** From black to white, a value for each part of the range. */
const Tones = Array.from({ length: 17 }, (_, i) => i / 16);

/** How much lighter each gray is than before. */
const lifts = (now: readonly Color[], before: readonly Color[]) =>
  now.map(([value], i) => value - before[i]![0]);

/** What a slider at its end does to some of the grays, by how light they are. */
const Tonal: ReadonlyArray<
  readonly [
    label: string,
    lighter: (tone: number) => boolean,
    same: (tone: number) => boolean,
  ]
> = [
  ["Exposure", (tone) => tone > 0 && tone < 1, (tone) => tone === 0],
  ["Contrast", (tone) => tone > 0.6 && tone < 1, (tone) => tone === 0.5],
  ["Highlights", (tone) => tone > 0.7 && tone < 0.9, (tone) => tone <= 0.5],
  ["Shadows", (tone) => tone > 0.1 && tone < 0.3, (tone) => tone >= 0.5],
  ["Whites", (tone) => tone > 0.4 && tone < 1, (tone) => tone === 0],
  ["Blacks", (tone) => tone < 0.6, (tone) => tone === 1],
];

test("each light slider moves the tones that it is named after", async ({
  page,
}) => {
  await openFolder(page, [grayRamp]);
  const { name } = grayRamp;
  const seen = () =>
    colorsAt(
      page,
      name,
      Tones.map((x) => [x, 0.5]),
    );
  const before = await seen();
  // The ramp goes up, and is gray.
  expect(before.every(([r, g, b]) => r === g && g === b)).toBe(true);

  for (const [label, lighter, same] of Tonal) {
    await test.step(label, async () => {
      const plain = await picture(page, name);
      await press(page, label, "End");
      await expect.poll(() => picture(page, name)).not.toBe(plain);
      await settled(page, name);
      const now = await seen();
      const by = lifts(now, before);
      Tones.forEach((tone, i) => {
        const what = `${label} on a gray of ${tone}`;
        if (lighter(tone)) expect(by[i], what).toBeGreaterThan(2);
        if (same(tone)) expect(Math.abs(by[i]!), what).toBeLessThanOrEqual(1);
      });
      if (label === "Contrast") {
        expect(by[4], "Contrast darkens the dark").toBeLessThan(-2);
      }
      // It stays gray.
      expect(now.every(([r, g, b]) => r === g && g === b)).toBe(true);
      await reset(page.getByRole("group", { name: ToolsOfAny }), label);
      await expect.poll(() => picture(page, name)).toBe(plain);
    });
  }
});

test("temperature warms and cools, and tint goes to magenta and green", async ({
  page,
}) => {
  await openFolder(page, [grayRamp]);
  const seen = async () =>
    (await colorsAt(page, grayRamp.name, [[0.5, 0.5]]))[0]!;
  /** Which of red, green and blue is ahead, and by how much. */
  const lean = async () => {
    const [r, g, b] = await seen();
    return { warm: r - b, magenta: (r + b) / 2 - g };
  };
  const tools = page.getByRole("group", { name: ToolsOfAny });
  await press(page, "Temperature", "End");
  await expect.poll(async () => (await lean()).warm).toBeGreaterThan(20);
  await press(page, "Temperature", "Home");
  await expect.poll(async () => (await lean()).warm).toBeLessThan(-20);
  await reset(tools, "Temperature");
  await expect.poll(lean).toEqual({ warm: 0, magenta: 0 });
  await press(page, "Tint", "End");
  await expect.poll(async () => (await lean()).magenta).toBeGreaterThan(10);
  await press(page, "Tint", "Home");
  await expect.poll(async () => (await lean()).magenta).toBeLessThan(-10);
});
