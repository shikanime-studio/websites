import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { enter } from "./accounts";
import { expectPlace } from "./folder";

/** A new project that is a photoshoot. The test answers as Accounts. */

test.describe.configure({ mode: "default" });

const someone = fc.record({
  sub: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc
    .tuple(fc.stringMatching(/^[a-z]{4,9}$/), fc.uuid())
    .map(([who, id]) => `${who}@${id}.example.com`),
  email_verified: fc.constant(true),
});
const word = fc.stringMatching(/^[A-Z][a-z]{3,9}$/);
const story = fc.record({
  maker: someone,
  guest: someone,
  project: fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/),
  friend: word,
  characters: fc.uniqueArray(word, { minLength: 2, maxLength: 3 }),
});

const newProject = (page: Page) =>
  page.getByRole("dialog", { name: "New project" });
const onShoot = (page: Page) =>
  page.getByRole("list", { name: "On the shoot" });

test("a photoshoot takes an account, and says so", async ({ page }) => {
  await page.goto("/?new=true");
  const dialog = newProject(page);
  const isShoot = dialog.getByRole("switch", { name: "This is a photoshoot" });
  await expect(isShoot).toBeDisabled();
  await isShoot.focus();
  await expect(page.getByText(/^Sign in first/)).toBeVisible();
  await expect(
    dialog.getByRole("combobox", { name: "Characters" }),
  ).toHaveCount(0);
});

test("someone makes a photoshoot, and a guest sees what they do on it", async ({
  browser,
}) => {
  test.slow();
  const { maker, guest, project, friend, characters } = await generated(
    "The shoot",
    story,
  );
  const mine = await enter(browser, maker);
  await mine.goto("/?new=true");
  const dialog = newProject(mine);
  const create = dialog.getByRole("button", { name: "Create project" });
  await expect(create).toBeDisabled();
  await dialog
    .getByRole("switch", { name: "This is a photoshoot" })
    .click({ force: true });
  await dialog
    .getByRole("textbox", { name: "Name", exact: true })
    .fill(project);
  for (const character of characters) {
    await dialog.getByRole("combobox", { name: "Characters" }).fill(character);
    await dialog.getByRole("combobox", { name: "Characters" }).press("Enter");
    await expect(dialog.getByText(character, { exact: true })).toBeVisible();
  }

  const people = dialog.getByRole("list", { name: "People" });
  const who = dialog.getByLabel("Add someone by name or email");
  await who.fill("somebody@nowhere");
  await who.press("Enter");
  await expect(dialog.getByText("This is not an email address.")).toBeVisible();
  // Enter keeps one of them, and does not make the project yet.
  for (const written of [guest.email, friend, friend]) {
    await who.fill(written);
    await who.press("Enter");
    await expect(who).toHaveValue("");
  }
  await expect(people.getByRole("listitem")).toHaveCount(3);
  await expect(people).toContainText(`${maker.name} (you)`);

  // Nothing is lost when it can't be sent, and it can be tried again.
  await mine.route("**/rpc/**", (route) => route.abort());
  await create.click();
  await expect(
    mine
      .getByRole("region", { name: "Notifications" })
      .getByText("The project could not be made. Try again."),
  ).toBeVisible();
  await mine.screenshot({ path: "/tmp/failed.png" });
  await mine.unroute("**/rpc/**");
  await expect(people.getByRole("listitem")).toHaveCount(3);
  await create.click();
  await expect(dialog).toBeHidden();

  // Its photos can come later, and whoever made it stays where they are.
  await expect(mine).toHaveURL(/\/$/);
  const card = mine.getByRole("article", { name: project, exact: true });
  await expect(card).toContainText("0 photos");
  await card.getByRole("button", { name: `Open ${project}` }).click();
  await expectPlace(mine, "library");
  await expect(
    mine.getByText(`There are no photos in “${project}”`),
  ).toBeVisible();
  await mine.goto("/");
  await card.getByRole("button", { name: `More for ${project}` }).click();
  await mine.getByRole("menuitem", { name: "People in it" }).click();
  await expect(mine.getByRole("heading", { name: project })).toBeVisible();
  const [called = ""] = guest.email.split("@");
  await expect(onShoot(mine).getByRole("listitem")).toHaveText([
    new RegExp(`${maker.name} \\(you\\).*Photographer`),
    new RegExp(`${called}.*Cosplayer`),
    new RegExp(`${friend}.*Cosplayer`),
  ]);

  const theirs = await enter(browser, guest);
  await theirs.getByRole("button", { name: "Join" }).click();
  await theirs.getByRole("link", { name: new RegExp(project) }).click();
  await expect(onShoot(theirs)).toContainText(`${guest.name} (you)`);
  await expect(onShoot(theirs)).not.toContainText("@");
  for (const character of characters) {
    await expect(theirs.getByText(character, { exact: true })).toBeVisible();
  }
  // They see what only the owner does, and can't do it.
  await expect(
    theirs.getByLabel("Add someone by name or email"),
  ).toBeDisabled();

  await mine.reload();
  await expect(onShoot(mine)).toContainText(guest.name);
  await onShoot(mine)
    .getByRole("button", { name: `Remove ${friend}` })
    .click();
  await expect(onShoot(mine).getByRole("listitem")).toHaveCount(2);
  const [first = ""] = characters;
  await mine.getByRole("combobox", { name: "Characters" }).press("Backspace");
  await expect(mine.getByText(characters.at(-1)!, { exact: true })).toHaveCount(
    0,
  );
  await mine.reload();
  await expect(onShoot(mine).getByRole("listitem")).toHaveCount(2);
  await expect(mine.getByText(first, { exact: true })).toBeVisible();
  await expect(mine.getByText(characters.at(-1)!, { exact: true })).toHaveCount(
    0,
  );
});
