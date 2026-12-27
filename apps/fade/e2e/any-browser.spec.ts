import type { BrowserContext, Page } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test as base, expect } from "@playwright/test";
import { slider } from "./folder";

/**
 * What Fade does in every browser, also one that opens no folder and has no
 * WebGPU. This runs in Chromium, Firefox and WebKit, the engine of Safari.
 */

const test = base.extend<{ context: BrowserContext }>({
  // WebKit keeps no files for a page that is in private, as pages are here.
  context: async ({ playwright, browserName, baseURL, launchOptions }, run) => {
    const folder = await mkdtemp(path.join(tmpdir(), "fade-"));
    const context = await playwright[browserName].launchPersistentContext(
      folder,
      { ...launchOptions, baseURL: baseURL! },
    );
    await context.addInitScript(() => {
      Reflect.deleteProperty(window, "showDirectoryPicker");
      Reflect.deleteProperty(Window.prototype, "showDirectoryPicker");
    });
    if (browserName === "firefox") {
      // Playwright answers for the user, for which it first calls off the
      // picker. The page would take that for the answer.
      await context.addInitScript(() =>
        addEventListener("cancel", (e) => e.stopImmediatePropagation(), true),
      );
    }
    // Without WebGPU, also where there is some.
    await context.route(/images\.worker/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: `Object.defineProperty(navigator, "gpu", { value: undefined });\n${await response.text()}`,
      });
    });
    await run(context);
    await context.close();
    await rm(folder, { recursive: true, force: true });
  },
  page: async ({ context }, run) => run(await context.newPage()),
});

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const pathOf = (name: string) =>
  new URL(`./fixtures/${name}`, import.meta.url).pathname;

const choose = async (page: Page, button: string, names: readonly string[]) => {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 10_000 }),
    page.getByRole("button", { name: button }).click(),
  ]);
  await chooser.setFiles(names.map(pathOf));
};
/** The large one, and not that in the filmstrip. */
const picture = (page: Page, name: string) =>
  page.getByRole("figure").getByRole("img", { name, exact: true });
const isDrawn = (page: Page, name: string) =>
  expect
    .poll(
      () =>
        picture(page, name).evaluate(
          (element) => (element as HTMLImageElement).naturalWidth,
        ),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(100);

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  // A new dev server may reload the page in the middle of the first load. What
  // was chosen before that is still there.
  await expect(async () => {
    await page.goto("/");
    if (!(await picture(page, first).isVisible())) {
      await choose(page, "Choose photos", [first, second]);
    }
    await expect(picture(page, first)).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 80_000 });
});

test("photos are chosen, looked at, and there after a refresh", async ({
  page,
}) => {
  await isDrawn(page, first);
  await expect(page.getByText("this browser has no WebGPU")).toBeVisible();
  await expect(page.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await isDrawn(page, second);
  await expect(page.getByText("2 / 2")).toBeVisible();

  await page.reload();
  await isDrawn(page, second);
  await expect(page.getByText("2 / 2")).toBeVisible();
});

test("the workspaces open, and the library knows the camera", async ({
  page,
}) => {
  const go = (name: string) =>
    page.getByRole("banner").getByRole("link", { name, exact: true }).click();
  await go("Library");
  const tools = page.getByRole("group", { name: "Library tools" });
  await expect(tools.getByText("SONY ILCE-7CM2")).toBeVisible();
  await expect(tools.getByText("1/640s")).toBeVisible();
  await go("Edit");
  await page
    .getByRole("group", { name: "Effects" })
    .getByRole("button", { name: "Effects" })
    .click();
  await expect(slider(page, "Dehaze")).toBeVisible();
  await expect(slider(page, "Exposure")).toBeVisible();

  // An edit is kept, for a browser that can show it.
  await slider(page, "Exposure").focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.05",
  );
  const version = page.getByRole("button", {
    name: "Exposure 0.05",
    exact: true,
  });
  await expect(version).toBeVisible();
  await page.reload();
  await expect(version).toBeVisible({ timeout: 20_000 });
});
