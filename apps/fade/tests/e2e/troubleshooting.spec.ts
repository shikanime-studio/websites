import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { settingsSection } from "@shikanime-studio/config/settings-page";
import * as fc from "fast-check";
import {
  enter,
  fixture,
  leavePlugins,
  leaveSettings,
  openFolder,
  openPlugins,
  openSettings,
  picture,
  press,
  search,
  settled,
  slider,
} from "../testings/folder";

/** Finding out how Fade is doing, and helping it. */

const name = "_DSC0385.JPG";

const part = (page: Page, title: string) =>
  page.getByRole("region", { name: title, exact: true });

const isFine = (page: Page) => part(page, "Nothing is wrong");
const isWrong = (page: Page) => part(page, "1 thing needs attention");

/** Something that nobody in Fade catches. */
const fail = (page: Page, message: string) =>
  page.evaluate((said) => {
    setTimeout(() => {
      throw new RangeError(said);
    });
  }, message);

/** Move the thumb of a slider there and back, by mouse. */
async function drag(page: Page, label: string) {
  const box = (await slider(page, label).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 8 });
  await page.mouse.move(x + 10, y, { steps: 8 });
  await page.mouse.up();
}

test("a panel follows what Fade does while a photo is edited", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await search(page, "troubleshooting");
  await expect(isFine(page)).toBeVisible();
  const pace = part(page, "While you drag");
  await expect(pace).toContainText("Drag a slider");

  await press(page, "Exposure", "End");
  await expect(part(page, "How long things take")).toContainText("render");
  await drag(page, "Exposure");
  await expect(pace.getByRole("img")).toHaveAccessibleName(
    /^\d+ frames? a second$/,
  );
  await expect(pace).toContainText(/stood still for \d/);
});

test("the graph of the last minute says how long the work took that is pointed at", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await search(page, "troubleshooting");
  await press(page, "Exposure", "End");
  const minute = part(page, "The last minute");
  const plot = minute.getByRole("img", { name: /^Fade did \d+ things?/ });
  await expect(plot).toBeVisible();
  await expect(minute).toContainText("Failed");
  // Drawing is the first of five rows, and the photo was drawn just now.
  await expect(async () => {
    const box = (await plot.boundingBox())!;
    for (let share = 0.99; share > 0.5; share -= 0.02) {
      await page.mouse.move(
        ...([box.x + box.width * share, box.y + box.height / 10] as const),
      );
      if (/\d (?:ms|sec)/.test((await minute.textContent()) ?? "")) return;
    }
    throw new Error("Nothing was drawn");
  }).toPass();
  await expect(minute).not.toContainText("Failed");
});

test("the photo engine can be restarted, and the edits stay", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  await search(page, "troubleshooting");
  const before = await settled(page, name);
  await press(page, "Exposure", "End");
  await expect.poll(() => picture(page, name)).not.toBe(before);
  const edited = await settled(page, name);
  const old = page
    .workers()
    .find((worker) => /images\.worker/.test(worker.url()))!;
  const isOver = old.waitForEvent("close");

  await page.getByRole("button", { name: "Restart the photo engine" }).click();
  await isOver;
  await expect.poll(() => picture(page, name)).toBe(edited);
  // And it draws what comes next.
  await press(page, "Exposure", "Home");
  await expect.poll(() => picture(page, name)).not.toBe(edited);
  await expect(page.getByText("Edits are not shown")).toHaveCount(0);
});

test("the report says what went wrong, and not what photos are called", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const word = await generated("word", fc.stringMatching(/^[a-z]{8,16}$/));
  await openFolder(page, [fixture(name)]);
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  const said = `${word} in ${name}`;
  for (let i = 0; i < 2; i++) await fail(page, said);
  await expect
    .poll(() => errors.filter((error) => error.includes(said)))
    .toHaveLength(2);

  // It went wrong while the module was off, and is there all the same.
  await search(page, "troubleshooting");
  await expect(isWrong(page)).toBeVisible();
  // What it means comes first, with what helps.
  await openSettings(page, "troubleshooting");
  await expect(isWrong(page)).toContainText("Something unexpected happened");
  await expect(isWrong(page)).toContainText("2 times, last at");
  await expect(isWrong(page)).not.toContainText("RangeError");
  await isWrong(page).getByRole("button", { name: "Reload the page" }).click();

  // That helped, and the error is still there for who asks.
  await expect(isFine(page)).toBeVisible();
  const wrong = part(page, "Errors");
  await expect(wrong.getByRole("listitem")).toHaveCount(1);
  await expect(wrong).toContainText("(2 times)");
  await expect(wrong).toContainText(`RangeError: ${word} in ${name}`);

  await page
    .getByRole("region", { name: "Troubleshooting" })
    .getByRole("button", { name: "Copy report" })
    .click();
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain(`RangeError: ${word}`);
  expect(report).toContain("photo: image/jpeg");
  expect(report).not.toContain(name);
  await expect(page.getByRole("textbox", { name: "The report" })).toHaveValue(
    report,
  );

  await wrong.getByRole("button", { name: "Clear the list" }).click();
  await expect(wrong).toContainText("There are none.");
});

test("the report leaves out the names of photos that the filter hides", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const word = await generated("word", fc.stringMatching(/^[a-z]{8,16}$/));
  await openFolder(page, [fixture(name), fixture("_DSC0455.JPG")]);
  await enter(page, "Library");
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  const filter = page.getByRole("dialog", { name: "Filter" });
  await filter.getByRole("button", { name: "Not marked" }).click();
  await page.keyboard.press("Escape");
  await expect(filter).toBeHidden();
  const thumbnail = page.getByRole("button", {
    ...{ name: `Select ${name}`, exact: true },
  });
  await page.keyboard.press("p");
  await expect(thumbnail).toHaveCount(0);

  await fail(page, `${word} in ${name}`);
  await search(page, "troubleshooting");
  await openSettings(page, "troubleshooting");
  await expect(part(page, "Errors")).toContainText(word);
  await page
    .getByRole("region", { name: "Troubleshooting" })
    .getByRole("button", { name: "Copy report" })
    .click();
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain(`RangeError: ${word}`);
  expect(report).not.toContain(name);
});

test("the module is off at first, and takes its panel and settings along", async ({
  page,
}) => {
  await openFolder(page, [fixture(name)]);
  const panel = part(page, "The last minute");
  await expect(slider(page, "Exposure")).toBeVisible();
  await expect(panel).toHaveCount(0);
  const turn = page.getByRole("switch", { name: "Troubleshooting" });
  for (const isOn of [true, false]) {
    await openPlugins(page);
    await expect(turn).toBeChecked({ checked: !isOn });
    await turn.click();
    await leavePlugins(page);
    await expect(slider(page, "Exposure")).toBeVisible();
    await expect(panel).toHaveCount(isOn ? 1 : 0);
    await openSettings(page);
    await expect(settingsSection(page, "troubleshooting")).toHaveCount(
      isOn ? 1 : 0,
    );
    await leaveSettings(page);
  }
});

test("what is wrong can be put away", async ({ page }) => {
  await openFolder(page, [fixture(name)]);
  await search(page, "troubleshooting");
  await fail(page, "gone");
  await isWrong(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(isFine(page)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("the settings say how it went, and all of it fits", async ({ page }) => {
    await openFolder(page, [fixture(name)]);
    await openPlugins(page);
    await page.getByRole("switch", { name: "Troubleshooting" }).click();
    await leavePlugins(page);
    await openSettings(page, "troubleshooting");
    await expect(isFine(page)).toBeInViewport();
    await expect(part(page, "The last minute").getByRole("img")).toBeVisible();
    await expect(part(page, "How long things take")).toBeVisible();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
  });
});
