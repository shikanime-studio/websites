import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { constantFrom, nat } from "fast-check";
import { sections } from "../../src/data/sections";
import { addressOf } from "../../src/lib/addresses";
import { anyPage, pagesIn, written } from "./written";

/** What a reader does with a page, whichever it is. */

/** Its name goes on with that of the page that is open. */
const pagesKey = /^Pages of this section/;

const listOf = (page: Page, name: string) =>
  page.getByRole("navigation", { name });
const pagesOf = (page: Page) => listOf(page, "Pages of this section");
const partsOf = (page: Page) => listOf(page, "On this page");

for (const { path, label } of sections) {
  test(`${label} reads from its first page to its last, and back`, async ({
    page,
  }) => {
    const order = pagesIn(path);
    // Every page is opened twice, and a section grows.
    test.setTimeout(30_000 + order.length * 2_000);
    await page.goto(addressOf(path));
    for (const [index, step] of order.entries()) {
      await expect(page).toHaveURL(addressOf(step.path));
      await expect(page).toHaveTitle(`${step.title} | Shikanime Studio Docs`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        step.title,
      );
      // The list says which page is open, and only that one.
      await expect(pagesOf(page).locator("[aria-current]")).toHaveText(
        step.label,
      );
      const next = page.locator("[rel=next]");
      if (index < order.length - 1) await next.click();
      else await expect(next).toHaveCount(0);
    }
    for (const step of order.toReversed().slice(1)) {
      await page.locator("[rel=prev]").click();
      await expect(page).toHaveURL(addressOf(step.path));
      // The address changes first, and until then the key is that of the page
      // before.
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        step.title,
      );
    }
    await expect(page.locator("[rel=prev]")).toHaveCount(0);
  });

  test(`every page of ${label} fits the narrowest phone`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 640 });
    for (const { path: at } of pagesIn(path)) {
      await page.goto(addressOf(at));
      await expect(page.locator(".language-mermaid")).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        at,
      ).toBe(320);
    }
  });
}

test("a page leads to its own file, to change it", async ({ page }) => {
  const { path, file } = await generated("The page", anyPage());
  await page.goto(addressOf(path));
  await expect(
    page.getByRole("link", { name: "Edit this page" }),
  ).toHaveAttribute(
    "href",
    `https://github.com/shikanime-studio/websites/edit/main/${file}`,
  );
});

test("a link in a page leads to the page it names", async ({ page }) => {
  // A link to a folder leads to GitHub, and only one to a file to a page.
  const toFile = /\]\(\.{1,2}\/[^)#]*\.md/;
  const { path } = await generated("The page", anyPage(toFile));
  await page.goto(addressOf(path));
  // An example also opens by itself, and that is not a page of the site.
  const links = page.locator(".prose a[href^='/']:not([href^='/examples/'])");
  const count = await links.count();
  const link = links.nth(await generated("The link", nat(count - 1)));
  const to = (await link.getAttribute("href"))!;
  await link.click();
  await expect(page).toHaveURL(to);
  const { title } = written.find(
    (one) => addressOf(one.path) === to.replace(/#.*$/, ""),
  )!;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});

test("a wide window always shows both lists, and lights the part on show", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  const { path } = await generated("The page", anyPage(/^#{2,3} /m));
  await page.goto(addressOf(path));
  await expect(pagesOf(page)).toBeVisible();
  await expect(page.getByRole("button", { name: pagesKey })).toBeHidden();
  const parts = partsOf(page).getByRole("link");
  const count = await parts.count();
  await expect(page.getByRole("button", { name: "On this page" })).toBeHidden();

  const part = parts.nth(await generated("The part", nat(count - 1)));
  await part.click();
  const name = ((await part.textContent()) ?? "").trim();
  await expect(
    page.locator(".prose").getByRole("heading", { name, exact: true }),
  ).toBeInViewport();
  await expect(partsOf(page).locator("[aria-current]")).toHaveText(name);
});

test("on a phone, a list closes when one changes one's mind", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("/products/fade/");
  const [key, list] = await generated(
    "The list",
    constantFrom(
      [pagesKey, "Pages of this section"] as const,
      [/^On this page$/, "On this page"] as const,
    ),
  );
  await page.getByRole("button", { name: key }).click();
  await expect(listOf(page, list)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(listOf(page, list)).toBeHidden();
  await expect(page).toHaveURL("/products/fade/");
});

test("the diagrams follow the device from day to night", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/platform/system-map/");
  const box = page.locator(".diagram svg .node rect").first();
  const fill = () => box.evaluate((node) => getComputedStyle(node).fill);
  await expect(box).toBeVisible();
  const day = await fill();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(fill).not.toBe(day);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(fill).toBe(day);
});

test("without scripts, a page is all there to read", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const { path, title } = await generated("The page", anyPage());
  await page.goto(addressOf(path));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(pagesOf(page)).toBeVisible();

  await page.goto("/platform/system-map/");
  await expect(page.locator(".diagram svg .node").first()).toBeVisible();
  await context.close();
});
