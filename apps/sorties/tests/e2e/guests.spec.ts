import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { person, plan, SHARED, whenAlive } from "./people";

const PHONE = { width: 390, height: 844 };
const word = fc.stringMatching(/^[A-Z][a-z]{5,10}$/);

test("someone who came along before is found by name, and anyone by address", async ({
  browser,
}) => {
  const [hostName, friendName, title] = await generated(
    "names",
    fc.uniqueArray(word, { minLength: 3, maxLength: 3 }),
  );
  const outsider = `${(await generated("guest", word)).toLowerCase()}@example.org`;
  const host = await person(browser, hostName!);
  const friend = await person(browser, friendName!);
  const link = await plan(host, { kind: "Outing", title: title! });
  await friend.page.goto(link);
  await whenAlive(friend.page);
  await friend.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(friend.page.getByText("You are coming.")).toBeVisible();

  const { page } = host;
  await page.setViewportSize(PHONE);
  await page.goto("/new");
  await whenAlive(page);
  await page.getByLabel("Title").fill("Again");
  const field = page.getByRole("combobox", { name: "Who to invite" });
  const chosen = page.getByRole("group", { name: "Who to invite" });
  await field.fill(friendName!.slice(0, 4).toLowerCase());
  await page.getByRole("option", { name: friendName! }).click();
  await expect(chosen).toContainText(friendName!);

  // A name that nobody has does not go along unseen.
  await field.fill("Nobody Yet");
  await expect(
    page.getByText("Nobody by this name yet.").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await expect(
    page.getByText("finish their email address: Nobody Yet").first(),
  ).toBeVisible();
  await expect(page).toHaveURL("/new");

  await field.fill(outsider);
  await page.getByRole("option", { name: outsider }).click();
  await expect(chosen).toContainText(outsider);
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await page.waitForURL(SHARED);
  for (const guest of [friendName!, outsider]) {
    await expect(page.getByText(guest).first()).toBeVisible();
  }
});

test("nobody learns of people from the sorties of others", async ({
  browser,
}) => {
  const host = await person(browser, await generated("host", word));
  const friend = await person(browser, await generated("friend", word));
  const link = await plan(host, {
    kind: "Outing",
    title: "Tea",
    guests: "hana@example.com",
  });
  await friend.page.goto(link);
  await whenAlive(friend.page);
  await friend.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(friend.page.getByText("You are coming.")).toBeVisible();

  await friend.page.goto("/new");
  await whenAlive(friend.page);
  const field = friend.page.getByRole("combobox", { name: "Who to invite" });
  for (const text of [host.name, "hana"]) {
    await field.fill(text);
    await expect(
      friend.page.getByText("Nobody by this name yet.").first(),
    ).toBeVisible();
    await expect(friend.page.getByRole("option")).toHaveCount(0);
  }
});

test("an address that was typed and not confirmed survives a refresh", async ({
  browser,
}) => {
  const { page } = await person(browser, await generated("host", word));
  const address = `${(await generated("guest", word)).toLowerCase()}@example.org`;
  await page.goto("/new");
  await whenAlive(page);
  await page.getByRole("combobox", { name: "Who to invite" }).fill(address);
  await page.reload();
  await expect(
    page.getByRole("group", { name: "Who to invite" }),
  ).toContainText(address);
});
