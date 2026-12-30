import type { BrowserContext, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test as base, expect } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import { FakeDrive } from "./drive";
import { fixture, slider, startProject, toProjects } from "./folder";

/**
 * What Fade does in every browser, also one that opens no folder and has no
 * WebGPU. This runs in Chromium, Firefox and WebKit, the engine of Safari. Those
 * with the tag `@phone` also run at the size of a phone.
 */

const test = base.extend<{ context: BrowserContext }>({
  // WebKit keeps no files for a page that is in private, as pages are here.
  context: async (
    { playwright, browserName, baseURL, launchOptions, contextOptions },
    run,
  ) => {
    const folder = await mkdtemp(path.join(tmpdir(), "fade-"));
    const context = await playwright[browserName].launchPersistentContext(
      folder,
      { ...launchOptions, ...contextOptions, baseURL: baseURL! },
    );
    // A context with a folder of its own takes no `storageState`, and on a phone
    // the question about visits would lie over the project to open.
    await context.addCookies(answeredNo("fade").cookies);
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
  page: async ({ context }, run, info) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        errors.push(message.text());
      }
    });
    await run(page);
    if (info.status === info.expectedStatus) return;
    // Playwright says this by itself only of the pages that it opened.
    const shown = await page.locator("body").ariaSnapshot();
    await writeFile(info.outputPath("page.md"), [...errors, shown].join("\n"));
  },
});

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const pathOf = (name: string) =>
  new URL(`./fixtures/${name}`, import.meta.url).pathname;

const choose = async (page: Page, button: string, names: readonly string[]) => {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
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
      { timeout: 60_000 },
    )
    .toBeGreaterThan(100);

test.beforeEach(async ({ page }) => {
  // A new dev server may reload the page in the middle of the first load.
  await expect(async () => {
    await page.goto("/projects?new=true");
    await choose(page, "Choose photos", [first, second]);
    await startProject(page, "Figures");
    await expect(picture(page, first)).toBeVisible();
  }).toPass({ timeout: 150_000 });
});

test(
  "photos are chosen, looked at, and there after a refresh",
  { tag: "@phone" },
  async ({ page }) => {
    await isDrawn(page, first);
    await expect(
      page.getByText("Edits can't be shown, and zoom is off."),
    ).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await isDrawn(page, second);

    await page.reload();
    await isDrawn(page, second);
  },
);

/** The one warning sign says more with a press: what, why and what helps. */
async function opensSign(page: Page, what: string, help: RegExp) {
  await page
    .getByRole("button", { name: "Doesn't work here" })
    .and(page.getByRole("button", { description: what }))
    .click();
  const words = page.getByRole("dialog", { name: what });
  await expect(words.getByText(what)).toBeVisible();
  await expect(words.getByText(help)).toBeVisible();
  await expect(
    words.getByRole("link", { name: "See what works" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(words).toBeHidden();
}

test("what this browser can't do is there, but off, with the reason", async ({
  page,
}) => {
  await isDrawn(page, first);
  const zoom = page.getByRole("group", { name: "Zoom" });
  await expect(zoom).toHaveAccessibleDescription(/no WebGPU/);
  await expect(zoom.getByRole("button")).toHaveCount(4);
  for (const button of await zoom.getByRole("button").all()) {
    await expect(button).toBeDisabled();
  }

  for (const name of ["Levels", "Vectorscope"])
    await expect(page.getByRole("region", { name })).toContainText(/no WebGPU/);
  await expect(page.getByLabel("Loading scope")).toHaveCount(0);

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Export" })
    .click();
  const save = page.getByRole("button", { name: "Export photo" });
  await expect(save).toBeDisabled();
  await expect(save).toHaveAccessibleDescription(/no WebGPU/);
  await opensSign(page, "Photos can't be exported.", /use Chrome/);

  await page.goto("/projects?new=true");
  const folder = page.getByRole("button", { name: "Choose a folder" });
  await expect(folder).toBeDisabled();
  await expect(folder).toHaveAccessibleDescription(/can't be opened/);
  await opensSign(page, "Folders can't be opened.", /use “Choose photos”/);
});

test("what won't work is said at the start, with what to do", async ({
  page,
}) => {
  const notice = page.getByText("Fade does not fully work in this browser");
  const section = page.getByRole("heading", {
    name: "Compatibility",
    level: 2,
  });
  await page.goto("/projects");
  await expect(notice).toBeVisible();
  await expect(
    page.getByText("Photos open, but their edits can't be shown or exported."),
  ).toBeVisible();

  await page.getByRole("link", { name: "See what works" }).click();
  await expect(section).toBeInViewport();
  const here = page.getByRole("list", { name: "This browser" });
  const edits = here.getByRole("listitem", { name: "See and export edits" });
  await expect(edits.getByText("Doesn't work")).toBeVisible();
  await expect(edits.getByText(/has no WebGPU/)).toBeVisible();
  const folders = here.getByRole("listitem", { name: "Open a folder" });
  await expect(folders.getByText("Doesn't work")).toBeVisible();
  for (const name of ["Add single photos", "Keep projects and edits"]) {
    const one = here.getByRole("listitem", { name });
    await expect(one.getByText("Works", { exact: true })).toBeVisible();
  }

  // Once waved away, it stays away.
  await page.goto("/projects");
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: /dismiss/i }).click();
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Figures" })).toBeVisible();
  await page.goto("/settings");
  await expect(edits.getByText("Doesn't work")).toBeVisible();
  await toProjects(page);
  await expect(page.getByRole("heading", { name: "Figures" })).toBeVisible();
  await expect(notice).toHaveCount(0);

  // Next to the photo the way there is still open.
  await page.goto("/");
  await isDrawn(page, first);
  await page
    .getByRole("figure")
    .getByRole("link", { name: "See what works" })
    .click();
  await expect(section).toBeInViewport();
  await expect(edits).toBeVisible();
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
    .getByRole("button", { name: "Effects", exact: true })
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
  await expect(version).toBeVisible();
});

test(
  "photos of the drive that were seen open without a network",
  { tag: "@phone" },
  async ({ context, page }) => {
    const drive = new FakeDrive();
    for (const name of [first, second]) {
      drive.put(`shoot/${name}`, Buffer.from(fixture(name).bytes));
    }
    await drive.serve(context);
    await page.evaluate(() =>
      localStorage.setItem("fade-drive-kind", `"studio"`),
    );
    await page.goto("/projects?new=true");
    await page.getByRole("button", { name: "Choose from drive" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose from drive" });
    await dialog.getByRole("button", { name: "shoot" }).click();
    await dialog.getByRole("button", { name: "Choose this folder" }).click();
    await expect(dialog).toBeHidden();
    await startProject(page, "From the drive");
    await isDrawn(page, first);
    await page.keyboard.press("ArrowRight");
    await isDrawn(page, second);

    drive.isReachable = false;
    await page.reload();
    await isDrawn(page, second);
    await page.keyboard.press("ArrowLeft");
    await isDrawn(page, first);
    expect(drive.downloads.get(`shoot/${first}`)).toBe(1);
    expect(drive.downloads.get(`shoot/${second}`)).toBe(1);
  },
);
