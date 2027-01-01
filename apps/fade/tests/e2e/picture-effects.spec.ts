import type { Page } from "@playwright/test";
import type { DrawnPicture } from "../testings/drawn-pictures";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { answerForAccounts } from "../testings/accounts";
import { button } from "../testings/controls";
import { drawnPicture } from "../testings/drawn-pictures";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  picture,
  press,
  settled,
  slider,
} from "../testings/folder";

/** Putting a picture over photos, such as a light leak, without any code. */

const camera = fixture("_DSC0385.JPG");
const { name } = camera;

const word = fc.stringMatching(/^[A-Z][a-z]{5,9}$/);
const cases = fc.record({
  person: fc.record({
    ...{
      sub: fc.uuid(),
      name: word,
      email: fc.emailAddress({ size: "small" }),
    },
    email_verified: fc.constant(true),
  }),
  file: word,
  about: fc.array(word, { minLength: 2, maxLength: 4 }).map((w) => w.join(" ")),
});

/** Presses what asks for a picture, and picks this one. */
async function pick(
  page: Page,
  press: () => Promise<void>,
  kind: DrawnPicture,
  file: string,
) {
  const { bytes } = await drawnPicture(page, kind, file);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
    press(),
  ]);
  const buffer = Buffer.from(bytes);
  await chooser.setFiles({
    name: `${file}.png`,
    mimeType: "image/png",
    buffer,
  });
}

const fromMenu = (page: Page) => async () => {
  await button(page, "Add effect").click();
  await page.getByRole("menuitem", { name: "From a picture" }).click();
};
const fromModules = (page: Page) => () =>
  button(page, "Effect from a picture").click();

const blend = (page: Page, name: string) =>
  page
    .getByRole("radiogroup", { name: "How the picture goes over the photo" })
    .getByRole("radio", { name });

/** All over the photo. */
const places = [0.05, 0.25, 0.5, 0.75, 0.95].flatMap((x) =>
  [0.05, 0.25, 0.5, 0.75, 0.95].map((y) => [x, y] as const),
);

test("a light leak only adds light, a frame covers the edges alone", async ({
  page,
}) => {
  test.slow();
  const { file } = await generated("a case", cases);
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  const before = await colorsAt(page, name, places);
  await enter(page, "Effects");

  await test.step("the photo has the leak at once", async () => {
    await pick(page, fromMenu(page), "leak", file);
    await expect.poll(() => picture(page, name)).not.toBe(original);
    await expect(blend(page, "Light")).toBeChecked();
    await expect(slider(page, "Strength")).toBeFocused();
    await settled(page, name);
    const after = await colorsAt(page, name, places);
    const added = after.flatMap((color, at) =>
      color.map((light, part) => light - before[at]![part]!),
    );
    // As far as the rounding of colors goes.
    expect(Math.min(...added)).toBeGreaterThanOrEqual(-2);
    expect(Math.max(...added)).toBeGreaterThan(20);
  });

  await test.step("without strength nothing is left of it", async () => {
    await press(page, "Strength", "Home");
    await expect.poll(() => picture(page, name)).toBe(original);
  });

  await test.step("another picture in its place", async () => {
    await pick(
      page,
      () => button(page, "Choose another").click(),
      "frame",
      "Frame",
    );
    await blend(page, "Cover").click();
    await expect(blend(page, "Cover")).toBeChecked();
    await press(page, "Strength", "End");
    const paper = [244, 240, 230];
    const far = async (x: number, y: number) => {
      const [color] = await colorsAt(page, name, [[x, y]]);
      return Math.max(...color!.map((part, at) => Math.abs(part - paper[at]!)));
    };
    // Its four sides, though the photo stands and the picture lies.
    for (const [x, y] of [
      ...([
        [0.02, 0.5],
        [0.98, 0.5],
      ] as const),
      ...([
        [0.5, 0.02],
        [0.5, 0.98],
      ] as const),
    ]) {
      await expect.poll(() => far(x, y)).toBeLessThanOrEqual(4);
    }
    const [inside] = await colorsAt(page, name, [[0.5, 0.5]]);
    const was = before[places.findIndex(([x, y]) => x === 0.5 && y === 0.5)]!;
    inside!.forEach((part, at) =>
      expect(Math.abs(part - was[at]!)).toBeLessThanOrEqual(2),
    );
  });

  await test.step("it is all there after a refresh", async () => {
    const drawn = await settled(page, name);
    await page.reload();
    await expect.poll(() => picture(page, name)).toBe(drawn);
  });
});

test("an effect with a picture reaches a friend, picture and all", async ({
  browser,
  context,
  page,
}) => {
  test.slow();
  const { person, file, about } = await generated("a case", cases);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const accounts = await answerForAccounts(person);
  try {
    await page.goto("/modules");
    await page.waitForLoadState("networkidle");
    await pick(page, fromModules(page), "dust", file);
    await expect(
      page.getByRole("heading", { level: 1, name: file }),
    ).toBeVisible();
    await expect(blend(page, "Light")).toBeChecked();

    await page.goto("/modules/send");
    await page
      .getByRole("main")
      .getByRole("button", { name: "Sign in" })
      .click();
    await expect(page.getByText("Its picture is shared with it")).toBeVisible();
    await page.getByRole("textbox", { name: /^What it does/ }).fill(about);
    await button(page, "Share").click();
    const sent = page.getByRole("list", { name: "What you shared" });
    await sent.getByRole("button", { name: `Link to ${file}` }).click();
    await expect(sent).toContainText("Copied!");
    const link = await page.evaluate(() => navigator.clipboard.readText());

    const other = await browser.newContext();
    const friend = await other.newPage();
    await friend.goto(link);
    await expect(friend.getByRole("slider").first()).toBeVisible();
    await button(friend, `Add ${file}`).click();
    await expect(
      friend.getByRole("img", { name: "The picture of the effect" }),
    ).toBeVisible();

    // From here on it is on this device.
    await expect(friend.getByRole("switch")).toBeChecked();
    await friend.reload();
    await expect(friend.getByRole("switch")).toBeChecked();
    await openFolder(friend, [camera]);
    await enter(friend, "Effects");
    const original = await settled(friend, name);
    await slider(friend, "Strength").last().focus();
    await friend.keyboard.press("End");
    await expect.poll(() => picture(friend, name)).not.toBe(original);
    await other.close();
  } finally {
    accounts.close();
  }
});

test("a file that is no picture makes no effect, and says so", async ({
  page,
}) => {
  await page.goto("/modules");
  await page.waitForLoadState("networkidle");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
    fromModules(page)(),
  ]);
  const text = await generated("a text", fc.string({ minLength: 1 }));
  await chooser.setFiles({
    ...{ name: "photo.png", mimeType: "image/png" },
    buffer: Buffer.from(text),
  });
  await expect(page.getByRole("alert")).toContainText(
    "This picture could not be used.",
  );
  expect(new URL(page.url()).pathname).toBe("/modules");
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));

  test("a picture becomes an effect, and all of it can be set", async ({
    page,
  }) => {
    const { file } = await generated("a case", cases);
    await page.goto("/modules");
    await page.waitForLoadState("networkidle");
    await pick(page, fromModules(page), "paper", file);
    await expect(
      page.getByRole("heading", { level: 1, name: file }),
    ).toBeVisible();
    await expect(blend(page, "Texture")).toBeChecked();
    await expect(slider(page, "Strength")).toBeVisible();
    await expectFitForPhone(page);
    await blend(page, "Dark").click();
    await expect(blend(page, "Dark")).toBeChecked();
  });
});
