import { expect, type Locator, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  addStep,
  fixture,
  openFolder,
  press,
  select,
  slider,
  versions,
} from "../testings/folder";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const photos = names.map(fixture);

test("edits are versioned per photo, forked, and survive a reload", async ({
  page,
}) => {
  await openFolder(page, photos);
  await expect(versions(page)).toHaveCount(1);

  // One burst of changes is one version.
  const exposure = await press(page, "Exposure", "ArrowRight", 4);
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toContainText("Exposure 0.20");

  // A masked overlay has settings of its own.
  await addStep(page, "Radial gradient");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");
  await press(page, "Exposure", "ArrowLeft", 2);
  await expect(versions(page).first()).toContainText("Radial 1");

  // Another photo starts clean.
  await select(page, names[1]);
  await expect(versions(page)).toHaveCount(1);
  await select(page, names[0]);
  await expect(
    page.getByRole("button", { name: "Hide Radial 1" }),
  ).toBeVisible();

  // Going back shows a version and adds none.
  const before = await versions(page).count();
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");
  await expect(versions(page)).toHaveCount(before);
  await expect(
    page.getByRole("button", { name: "Hide Radial 1" }),
  ).toBeHidden();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");

  // It is still what shows after a reload.
  await page.reload();
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");

  // An edit from there starts a fork, and the newer versions stay.
  await press(page, "Exposure", "ArrowLeft", 2);
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toHaveAttribute("aria-current", "true");
  await page.getByRole("combobox", { name: "Fork" }).click();
  await page.getByRole("option", { name: "Main" }).click();
  await expect(versions(page)).toHaveCount(before);
  await expect(
    page.getByRole("button", { name: "Hide Radial 1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Global", exact: true }).click();

  // A fork leaves the first line of edits as it was.
  await page.getByRole("button", { name: "Fork from Exposure 0.20" }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);

  // Reload before the autosave delay has passed.
  await press(page, "Exposure", "ArrowRight", 1);
  await page.reload();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.25");
  await expect(versions(page)).toHaveCount(3);
});

test("a pinned version stays in view with its note, from any fork", async ({
  page,
}) => {
  const words = fc.stringMatching(/^[a-z]{3,9}( [a-z]{3,9}){1,4}$/);
  const note = await generated("note", words);
  await openFolder(page, photos);
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);

  // Nothing is pinned at first, and pinning adds no version.
  const pinned = page
    .getByRole("list", { name: "Pinned versions" })
    .getByRole("listitem");
  await expect(pinned).toHaveCount(0);
  await page.getByRole("button", { name: "Pin Exposure 0.20" }).click();
  await expect(pinned).toHaveCount(1);
  await expect(versions(page)).toHaveCount(2);
  // The history below has its own title, and marks which of them it is.
  const tile = page.getByRole("region", { name: "Versions", exact: true });
  await expect(tile.getByText("History", { exact: true })).toBeVisible();
  const marked = versions(page).filter({
    has: page.locator("[data-pin-mark]"),
  });
  await expect(marked).toHaveCount(1);
  await expect(marked).toContainText("Exposure 0.20");

  await pinned.getByRole("button", { name: "Note on Exposure 0.20" }).click();
  await page
    .getByRole("textbox", { name: "Note on Exposure 0.20" })
    .pressSequentially(note);
  await pinned
    .getByRole("button", { name: "Close the note on Exposure 0.20" })
    .click();
  await expect(pinned).toContainText(note);

  // From a fork that does not have it, it is still there, and leads back.
  await page.getByRole("button", { name: "Fork from Original" }).click();
  await expect(versions(page)).toHaveCount(1);
  await page.reload();
  await expect(pinned).toContainText(note);
  await pinned
    .getByRole("button", { name: "Exposure 0.20", exact: true })
    .click();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await expect(pinned).toHaveAttribute("aria-current", "true");

  // Its note stays with it once it is no longer pinned.
  await pinned.getByRole("button", { name: "Unpin Exposure 0.20" }).click();
  await expect(pinned).toHaveCount(0);
  await expect(versions(page).first()).toContainText(note);
  await page.reload();
  await expect(versions(page).first()).toContainText(note);
  await expect(pinned).toHaveCount(0);
});

test("a version is called what someone types over its name, and lists what changed", async ({
  page,
}) => {
  const words = fc.stringMatching(/^[a-z]{3,9}( [a-z]{3,9}){1,2}$/);
  const [first, second] = await generated("titles", fc.tuple(words, words));
  await openFolder(page, photos);
  await press(page, "Exposure", "ArrowRight", 4);
  const newest = versions(page).first();
  await expect(newest).toContainText("Exposure 0.20");
  // Its name says all of it.
  const changes = newest.getByRole("list").getByRole("listitem");
  await expect(changes).toHaveCount(0);

  const { height } = (await newest.boundingBox())!;
  await newest.getByText("Exposure 0.20").dblclick();
  const field = newest.getByRole("textbox", { name: "Name of Exposure 0.20" });
  await expect(field).toBeFocused();
  // Nothing moves for the field.
  expect((await newest.boundingBox())!.height).toBe(height);
  await field.fill(first);
  await field.press("Enter");
  await expect(
    newest.getByRole("button", { name: first, exact: true }),
  ).toBeFocused();
  await expect(changes).toHaveText([/^Exposure\s*0\.20$/]);
  await page.reload();
  await expect(changes).toHaveText([/^Exposure\s*0\.20$/]);

  // The key for it names the version, and not the step.
  await newest.getByRole("button", { name: first, exact: true }).focus();
  await page.keyboard.press("F2");
  await expect(
    page.getByRole("textbox", { name: "Name of the step" }),
  ).toHaveCount(0);
  await page.getByRole("textbox", { name: `Name of ${first}` }).fill(second);
  await page.keyboard.press("Enter");
  await expect(newest).toContainText(second);

  // Without a title it has its own name again, also from the menu.
  await newest.getByText(second).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: `Name of ${second}` }).fill("");
  await page.keyboard.press("Enter");
  await expect(newest.getByText("Exposure 0.20")).toBeVisible();
  await expect(changes).toHaveCount(0);
});

test("a version is as high as its picture, however late its styles come", async ({
  page,
}) => {
  // What a new dev server answers, before it has compiled the panel.
  await page.route("**/virtual:stylex.css", (route) =>
    route.fulfill({ contentType: "text/css", body: "" }),
  );
  await openFolder(page, [fixture(names[0])]);
  const row = versions(page).first();
  const picture = row.locator("[data-version-preview]");
  const heightOf = async (part: Locator) => (await part.boundingBox())!.height;
  await expect
    .poll(
      async () =>
        (await heightOf(row.getByRole("button").first())) -
        (await heightOf(picture)),
    )
    .toBeGreaterThanOrEqual(0);
});

test("keeps one version for one tool, and undoes each move by keyboard", async ({
  page,
}) => {
  await openFolder(page, photos);
  const exposure = await press(page, "Exposure", "ArrowRight", 2);
  const top = versions(page).first();
  await expect(top).toContainText("Exposure 0.10");
  await press(page, "Exposure", "ArrowRight", 2);
  await expect(top).toContainText("Exposure 0.20");
  await expect(versions(page)).toHaveCount(2);

  // Another tool starts another one.
  const saturation = await press(page, "Saturation", "ArrowRight", 3);
  await expect(versions(page)).toHaveCount(3);
  await expect(top).toContainText("Saturation");

  // Each rest is a step back, past what is a version already.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(saturation).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.1");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  await expect(undo).toBeDisabled();

  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.1");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");

  // It still goes back after a reload, and nothing is lost on the way.
  await page.reload();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await undo.click();
  await expect(exposure).not.toHaveAttribute("aria-valuenow", "0.2");
  await expect(
    page.getByRole("button", { name: "Exposure 0.20", exact: true }),
  ).toBeVisible();
});
