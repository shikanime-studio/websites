import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";
import { makeQuickly, person, plan } from "../testings/people";
import { agreeToBeFound, allow, studioPerson } from "../testings/studio-people";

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
  const link = await plan(host, { title: title! });
  await friend.page.goto(link);
  await whenAlive(friend.page);
  await friend.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(friend.page.getByText("You are coming.")).toBeVisible();

  const { page } = host;
  await page.setViewportSize(PHONE);
  await makeQuickly(page, "Again");
  await page.getByRole("button", { name: "Invite people" }).click();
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
  await page.getByRole("button", { name: "Save the guests" }).click();
  await expect(
    page.getByText("finish their email address: Nobody Yet").first(),
  ).toBeVisible();
  await expect(field).toBeVisible();

  await field.fill(outsider);
  await page.getByRole("option", { name: outsider }).click();
  await expect(chosen).toContainText(outsider);
  await page.getByRole("button", { name: "Save the guests" }).click();
  await expect(field).toHaveCount(0);
  // Not only on the screen: it is there again after a refresh.
  await page.reload();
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
    title: "Tea",
    guests: "hana@example.com",
  });
  await friend.page.goto(link);
  await whenAlive(friend.page);
  await friend.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(friend.page.getByText("You are coming.")).toBeVisible();

  await makeQuickly(friend.page, "Mine");
  await friend.page.getByRole("button", { name: "Invite people" }).click();
  const field = friend.page.getByRole("combobox", { name: "Who to invite" });
  for (const text of [host.name, "hana"]) {
    await field.fill(text);
    await expect(
      friend.page.getByText("Nobody by this name yet.").first(),
    ).toBeVisible();
    await expect(friend.page.getByRole("option")).toHaveCount(0);
  }
});

test("an address that was typed and not confirmed is invited too", async ({
  browser,
}) => {
  const { page } = await person(browser, await generated("host", word));
  const address = `${(await generated("guest", word)).toLowerCase()}@example.org`;
  await makeQuickly(page, "Tea");
  await page.getByRole("button", { name: "Invite people" }).click();
  await page.getByRole("combobox", { name: "Who to invite" }).fill(address);
  await page.getByRole("button", { name: "Save the guests" }).click();
  await page.reload();
  await expect(page.getByText(address).first()).toBeVisible();
});

test("someone of the studio who agreed to it is found by name", async ({
  browser,
}) => {
  test.slow();
  const [hostName, agreedName, silentName] = await generated(
    "studio names",
    fc.uniqueArray(word, { minLength: 3, maxLength: 3 }),
  );
  const agreed = await studioPerson(browser, agreedName!);
  await studioPerson(browser, silentName!);
  await agreeToBeFound(agreed.page);

  const { page } = await studioPerson(browser, hostName!, { viewport: PHONE });
  await makeQuickly(page, "Tea");
  const link = page.url();
  await page.getByRole("button", { name: "Invite people" }).click();
  const field = page.getByRole("combobox", { name: "Who to invite" });
  const chosen = page.getByRole("group", { name: "Who to invite" });

  // Asked for only once it would help, and the field is open again after it.
  const connect = page.getByRole("button", { name: "Allow finding people" });
  await expect(connect).toHaveCount(0);
  await field.fill(agreedName!);
  await connect.click();
  await allow(page);
  await expect(page).toHaveURL(`${link}?open=guests`);
  await whenAlive(page);

  await field.fill(silentName!);
  await expect(
    page.getByText("Nobody by this name yet.").first(),
  ).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(connect).toHaveCount(0);

  await field.fill(agreedName!.slice(0, 4).toLowerCase());
  const option = page.getByRole("option", { name: agreedName! });
  await expect(option).toContainText("Shikanime Studio account");
  await expect(option).not.toContainText("@");
  await option.click();
  await expect(chosen).toContainText(agreedName!);
  await page.getByRole("button", { name: "Save the guests" }).click();
  await expect(field).toHaveCount(0);
  await expect(page.getByText(agreedName!).first()).toBeVisible();
});
