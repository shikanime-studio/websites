import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import { constantFrom, stringMatching } from "fast-check";
import { addressOf, libraryId } from "../../src/lib/addresses";
import { libraries } from "../../src/lib/reference/packages";

/** What someone who builds an app looks up. */

const examples = readdirSync("src/components/examples").map((file) =>
  file.replace(".tsx", ""),
);

for (const width of [320, 1280]) {
  test(`every example draws at ${String(width)} pixels, and fits`, async ({
    page,
  }) => {
    test.slow();
    const problems: string[] = [];
    page.on("pageerror", ({ message }) => problems.push(message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await page.setViewportSize({ width, height: 720 });
    for (const name of examples) {
      await page.goto(`/examples/${name}/`, { waitUntil: "networkidle" });
      await expect(page.locator("[data-stage] > *").first()).toBeAttached();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name,
      ).toBe(width);
    }
    expect(problems).toEqual([]);
  });
}

test("an example works inside its page, and shows its code and options", async ({
  page,
}) => {
  await page.goto("/design/");
  await page
    .locator(".prose")
    .getByRole("link", { name: "Components" })
    .click();
  await page.locator(".prose").getByRole("link", { name: "Tabs" }).click();
  await expect(page).toHaveURL("/design/components/tabs/");

  const example = page.frameLocator("iframe[data-example]");
  const name = await generated("The tab", constantFrom("Events", "Artists"));
  await expect(example.getByRole("tablist")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await example.getByRole("tab", { name }).click();
  await expect(
    example.getByRole("tab", { name, selected: true }),
  ).toBeVisible();
  await expect(example.getByRole("tabpanel")).toBeVisible();

  await expect(page.locator("pre", { hasText: "<StudioTabs" })).toBeVisible();
  await expect(
    page.getByRole("row", { name: /^defaultTab required/ }),
  ).toBeVisible();
});

test("a link of an example leads nowhere", async ({ page }) => {
  await page.goto("/design/components/path/", { waitUntil: "networkidle" });
  const example = page.frameLocator("iframe[data-example]");
  await example.getByRole("link", { name: "Drive" }).click();
  await expect(example.getByRole("link", { name: "Drive" })).toBeVisible();
  await expect(page).toHaveURL("/design/components/path/");
});

test("a dialog gives the page back, with what was made in it", async ({
  page,
}) => {
  await page.goto("/examples/Dialogs/", { waitUntil: "networkidle" });
  const name = await generated("The name", stringMatching(/^[a-z]{1,20}$/));
  const key = page.getByRole("button", { name: "New project" });
  await key.click();
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await page.getByRole("button", { name: "Make it" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(key).toBeFocused();
  await expect(page).toHaveURL("/examples/Dialogs/");
  await expect(
    page.getByRole("link", { name: `Open ${name}`, exact: true }),
  ).toBeVisible();
});

test("an example is as high as what is in it", async ({ page }) => {
  await page.goto("/design/components/panel/");
  const frame = page.locator("iframe[data-example]");
  const stage = page
    .frameLocator("iframe[data-example]")
    .locator("[data-stage]");
  await expect
    .poll(async () => {
      const [around, inside] = await Promise.all([
        frame.boundingBox(),
        stage.boundingBox(),
      ]);
      return Math.abs((around?.height ?? 0) - (inside?.height ?? -99));
    })
    .toBeLessThan(2);
});

test("the examples follow the theme that is chosen", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/design/components/panel/", { waitUntil: "networkidle" });
  const body = page.frameLocator("iframe[data-example]").locator("body");
  const ground = () =>
    body.evaluate((node) => getComputedStyle(node).backgroundColor);
  await expect(body).toBeVisible();
  const before = await ground();
  await chooseInNavbar(page, "Dark");
  await expect.poll(ground).not.toBe(before);
});

test("a library has its page, with what it gives", async ({ page }) => {
  await page.goto("/products/libraries/");
  const links = page.locator(".prose a[href^='/products/libraries/']");
  const found = await links.evaluateAll((all) =>
    all.map((link) => link.getAttribute("href")),
  );
  expect(new Set(found)).toEqual(
    new Set(libraries.map((library) => addressOf(libraryId(library)))),
  );

  await page.goto(addressOf(libraryId("plugins")));
  await page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name: "Reference" })
    .click();
  await expect(
    page.locator("#reference ~ .prose__table").first().getByRole("row").nth(1),
  ).toBeInViewport();
});
