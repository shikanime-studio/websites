import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import * as fc from "fast-check";
import {
  enter,
  fixture,
  openFolder,
  openPanel,
  openPlugins,
  photo,
  unfold,
} from "../testings/folder";
import { openModule } from "../testings/live";

/** Finding out what a tool is for, by mouse, keyboard and finger. */

const { name, bytes } = fixture("_DSC0385.JPG");

/** What their names say well enough. */
const Plain = ["Info", "Camera", "Files"];

/** A tool of each place, which says that the place has come. */
const Known = {
  Crop: "Crop",
  Effects: "Detail",
  Color: "Curve",
} as const;

const about = (page: Page, what: string) =>
  page.getByRole("link", { name: `About ${what}`, exact: true });
const guide = (page: Page) => page.getByRole("article");
const title = (page: Page, name: string, level: 1 | 2 = 1) =>
  guide(page).getByRole("heading", { name, exact: true, level });

/** The tools in view, by the titles that fold them, and whether each has a key. */
const toolsIn = (page: Page) =>
  page.locator(".group\\/tool").evaluateAll((tools) =>
    tools.flatMap((tool) => {
      const name = tool.querySelector(".studio-label")?.textContent;
      return name
        ? [
            {
              name,
              hasKey: !!tool.querySelector(`[aria-label="About ${name}"]`),
            },
          ]
        : [];
    }),
  );

test("every tool and panel that needs it has a way to its guide", async ({
  page,
}) => {
  await openFolder(page, [{ name, bytes }]);
  for (const place of ["Crop", "Effects", "Color"] as const) {
    await enter(page, place);
    await expect(async () => {
      const tools = await toolsIn(page);
      const wrong = tools.filter(
        ({ name, hasKey }) => hasKey === Plain.includes(name),
      );
      expect(tools.map(({ name }) => name)).toContain(Known[place]);
      expect(wrong).toEqual([]);
    }).toPass({ timeout: 20_000 });
  }
  for (const panel of ["Steps", "Levels", "Vectorscope", "Versions"]) {
    await openPanel(page, panel);
    await expect(about(page, panel)).toBeVisible();
  }
  await enter(page, "Library");
  const info = await openPanel(page, "Info");
  await expect(info.getByRole("link", { name: "About Info" })).toHaveCount(0);
});

test("the guide of a tool opens with the keyboard, and the photo is there after it", async ({
  page,
}) => {
  await openFolder(page, [{ name, bytes }]);
  await enter(page, "Color");
  const fold = page.getByRole("button", { name: "Curve", exact: true });
  const isOpen = await fold.getAttribute("aria-expanded");

  await about(page, "Curve").focus();
  await page.keyboard.press("Enter");
  await expect(title(page, "Curve")).toBeVisible();
  await expect(guide(page)).toContainText("adds contrast");

  await page.goBack();
  await expect(photo(page, name)).toBeVisible();
  await expect(fold).toHaveAttribute("aria-expanded", isOpen ?? "");

  // A panel has its place on a page with others.
  await openPanel(page, "Vectorscope");
  await about(page, "Vectorscope").click();
  await expect(title(page, "Vectorscope", 2)).toBeInViewport();
});

test("the guide is in the language of the reader", async ({ page }) => {
  await page.goto("/guide/tools/curve");
  await chooseInNavbar(page, "Français");
  await expect(title(page, "Courbe")).toBeVisible();
  await expect(guide(page)).toHaveAttribute("lang", "fr");
});

test("every module leads to its guide, also one that is not added", async ({
  page,
}) => {
  await openFolder(page, [{ name, bytes }]);
  await openPlugins(page);
  const cards = page.getByRole("main").getByRole("listitem");
  await expect(about(page, "Halation")).toBeVisible();
  // Each card has a switch, and the way to its guide before it.
  const without = await cards.evaluateAll((all) =>
    all
      .filter((card) => card.querySelector('[role="switch"]'))
      .filter((card) => !card.querySelector('a[href^="/guide/"]'))
      .map((card) => card.getAttribute("aria-label")),
  );
  expect(without).toEqual([]);

  await about(page, "Halation").click();
  await expect(title(page, "Halation")).toBeVisible();
  await expect(guide(page)).toContainText(
    "Size says how far the glow reaches.",
  );
  await expect(guide(page).getByRole("listitem")).toHaveText([
    "Strength",
    "Size",
    "From brightness",
  ]);

  await guide(page).getByRole("link", { name: "See it in Modules" }).click();
  await about(page, "Halation").click();
  await expect(title(page, "Halation")).toBeVisible();
});

test("the guide of a module someone made shows their words as plain text", async ({
  page,
}) => {
  const word = fc.stringMatching(/^[A-Z][a-z]{3,8}$/);
  const { label, first } = await generated(
    "a module with a guide",
    fc.record({ label: word, first: word }),
  );
  const written = `<img src=x onerror="document.title='${first}'"> <b>${first}</b>`;
  await openFolder(page, [{ name, bytes }]);
  await openModule(
    page,
    `define({
      id: "told",
      label: ${JSON.stringify(label)},
      guide: ${JSON.stringify(`${first} comes first.\n${written}`)},
      start: (fade) => fade.show([{ text: "Here" }]),
    });`,
  );
  await about(page, label).click();
  await expect(title(page, label)).toBeVisible();
  await expect(guide(page).getByText(written, { exact: true })).toBeVisible();
  await expect(guide(page).locator("img, b")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });

  test("a tap opens the guide of the tool in view", async ({ page }) => {
    await openFolder(page, [{ name, bytes }]);
    const color = page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name: "Color" });
    await color.tap();
    await unfold(page, "Curve");
    await about(page, "Curve").tap();
    await expect(title(page, "Curve")).toBeInViewport();
    await page.goBack();
    await expect(photo(page, name)).toBeVisible();
  });
});
