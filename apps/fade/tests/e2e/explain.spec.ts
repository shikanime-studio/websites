import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { enter, fixture, openFolder, openPanel } from "../testings/folder";

/** Finding out what a tool is for, by mouse, keyboard and finger. */

const { name, bytes } = fixture("_DSC0385.JPG");

/** What their names say well enough. */
const Plain = ["Info", "Camera", "Files"];

/** A tool of each place, which says that the place has come. */
const Known = {
  Frame: "Crop",
  Effects: "Grain",
  Color: "Curve",
} as const;

const about = (page: Page, what: string) =>
  page.getByRole("button", { name: `About ${what}`, exact: true });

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

test("every tool and panel that needs it can be asked what it is for", async ({
  page,
}) => {
  await openFolder(page, [{ name, bytes }]);
  for (const place of ["Frame", "Effects", "Color"] as const) {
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
  for (const name of ["Info", "Camera", "Project", "Sort"]) {
    const panel = await openPanel(page, name);
    await expect(
      panel.getByRole("button", { name: `About ${name}` }),
    ).toHaveCount(Plain.includes(name) ? 0 : 1);
  }
});

test("an explanation opens and closes with the keyboard, and folds nothing", async ({
  page,
}) => {
  await openFolder(page, [{ name, bytes }]);
  await enter(page, "Color");
  const title = page.getByRole("button", { name: "Curve", exact: true });
  const isOpen = await title.getAttribute("aria-expanded");

  await about(page, "Curve").focus();
  await page.keyboard.press("Enter");
  const text = page.getByRole("dialog", { name: "About Curve" });
  await expect(text).toContainText("A soft S adds contrast.");
  // What has the focus is read out.
  await expect(text.locator(":focus")).toContainText("A soft S adds contrast.");
  expect(await title.getAttribute("aria-expanded")).toBe(isOpen);

  await page.keyboard.press("Escape");
  await expect(text).toBeHidden();
  await expect(about(page, "Curve")).toBeFocused();
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });

  test("a tap explains the tool in view, and the text fits the screen", async ({
    page,
  }) => {
    await openFolder(page, [{ name, bytes }]);
    await page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name: "Color" })
      .tap();
    for (const tool of ["Curve", "Vectorscope"]) {
      await page.getByRole("tab", { name: tool, exact: true }).tap();
      await about(page, tool).tap();
      const text = page.getByRole("dialog", { name: `About ${tool}` });
      await expect(text).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(text).toBeHidden();
    }
    await about(page, "Steps").tap();
    await expect(
      page.getByRole("dialog", { name: "About Steps" }),
    ).toBeInViewport({ ratio: 1 });
  });
});
