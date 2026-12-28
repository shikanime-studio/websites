import type { Person } from "./people";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  dayFromNow,
  openMore,
  person,
  plan,
  SHARED,
  whenAlive,
} from "./people";
import { studioPerson } from "./studio-people";

/** Asking someone for a shoot, and who gets to be part of it. */

const word = fc.stringMatching(/^[A-Z][a-zéàü]{2,9}$/);
const people = fc.uniqueArray(word, { minLength: 2, maxLength: 2 });
/** With all that means something else in a calendar file. */
const titles = fc
  .tuple(word, fc.constantFrom(", ", "; ", " \\ ", ": ", " "), word)
  .map((parts) => parts.join(""));

test("a photographer hears of a request, and accepts it", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const [client, photographer] = await generated("Who", people);
  const title = await generated("The shoot", titles);
  // Accounts keeps the news, so both have an account there.
  const asks = await studioPerson(browser, client!);
  const runs = await studioPerson(browser, photographer!);
  const link = await plan(asks, { kind: "Shoot", title, photographer: runs });
  await expect(asks.page.getByText("Requested").first()).toBeVisible();

  // It is told behind the answer, so it can take a moment.
  await expect(async () => {
    await runs.page.goto("/");
    await expect(
      runs.page.getByRole("button", { name: "Notifications: 1" }),
    ).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await whenAlive(runs.page);
  await runs.page.getByRole("button", { name: /Notifications/ }).click();
  const news = runs.page
    .getByRole("dialog", { name: "Notifications" })
    .getByRole("link")
    .filter({ hasText: title });
  await expect(news).toContainText(client!);
  await news.click();
  await runs.page.getByRole("button", { name: "Move to Accepted" }).click();
  // Without a date it can't be said to have one.
  await openMore(runs.page);
  await expect(
    runs.page.getByRole("button", { name: "Move to Shoot completed" }),
  ).toBeVisible();
  await expect(
    runs.page.getByRole("button", { name: "Move to Date set" }),
  ).toHaveCount(0);

  // Who asked sees it, and leaves the next step to the photographer.
  await asks.page.goto(link);
  await expect(asks.page.getByText("Accepted").first()).toBeVisible();
  await asks.page.getByRole("link", { name: "Open the shoot" }).click();
  await openMore(asks.page);
  await expect(
    asks.page.getByText("The photographer moves the shoot forward."),
  ).toBeVisible();
  await expect(asks.page.getByRole("button", { name: /^Move to/ })).toHaveCount(
    0,
  );
});

/** Saves a page of theirs, and returns the end of its address. */
async function publish({ page }: Person): Promise<string> {
  const handle = randomUUID().slice(0, 13);
  await page.goto("/profile");
  await whenAlive(page);
  await page.getByRole("textbox", { name: /^Handle/ }).fill(handle);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  return handle;
}

test("a request made on a photographer's page reaches them", async ({
  browser,
}) => {
  const [client, photographer] = await generated("Who", people);
  const title = await generated("The shoot", titles);
  const asks = await person(browser, client!);
  const shoots = await person(browser, photographer!);
  const handle = await publish(shoots);

  await asks.page.goto(`/${handle}`);
  await whenAlive(asks.page);
  await asks.page.getByRole("link", { name: "Request a shoot" }).click();
  const named = asks.page.locator("form").getByText(photographer!);
  await expect(named).toBeVisible();
  await expect(asks.page.getByLabel("Photographer's email")).toHaveCount(0);
  // The name stays while the form is filled in, also after a refresh.
  await expect(asks.page).toHaveURL("/new");
  await asks.page.reload();
  await whenAlive(asks.page);
  await expect(named).toBeVisible();
  await expect(asks.page.locator("body")).not.toContainText(shoots.email);

  await asks.page.getByLabel("Title").fill(title);
  await asks.page
    .getByRole("button", { name: "Create and get the link" })
    .click();
  await asks.page.waitForURL(SHARED);

  await shoots.page.goto("/");
  await shoots.page.getByRole("link", { name: title }).click();
  await expect(
    shoots.page.getByRole("button", { name: "Move to Accepted" }),
  ).toBeVisible();
});

test("a request can go to someone else, or to nobody", async ({ browser }) => {
  const [client, photographer] = await generated("Who", people);
  const asks = await person(browser, client!);
  const shoots = await person(browser, photographer!);
  const handle = await publish(shoots);
  const { page } = asks;
  const named = page.getByRole("main").getByText(photographer!);

  await page.goto(`/new?kind=shoot&for=${handle}`);
  await expect(named).toBeVisible();
  // The start page says it too, since it can send the same form.
  await page.goto("/");
  await expect(named).toBeVisible();
  await page.goto("/new");
  await whenAlive(page);
  await page.getByRole("button", { name: "Ask someone else" }).click();
  await expect(named).toHaveCount(0);
  await expect(page.getByLabel("Photographer's email")).toBeVisible();

  // Someone fills in the form while the photographer stops taking requests.
  await page.goto(`/new?for=${handle}`);
  await expect(named).toBeVisible();
  await whenAlive(page);
  await shoots.page.getByRole("switch", { name: /requests/i }).click();
  await shoots.page.getByRole("button", { name: "Save profile" }).click();
  await expect(shoots.page.getByText("Saved.")).toBeVisible();
  await shoots.page.goto(`/${handle}`);
  await expect(
    shoots.page.getByText("Not taking requests right now."),
  ).toBeVisible();
  await page.getByLabel("Title").fill(await generated("The shoot", titles));
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await expect(
    page.getByText("This photographer is not taking requests").first(),
  ).toBeVisible();

  for (const [address, reason] of [
    [handle, "Not taking requests right now."],
    [randomUUID(), "No photographer has this page."],
  ] as const) {
    await page.goto(`/new?kind=shoot&for=${address}`);
    await expect(page.getByText(reason).first()).toBeVisible();
    await expect(named).toHaveCount(0);
  }
});

test("an invitation that was taken back lets nobody in", async ({
  browser,
}) => {
  const [host, late] = await generated("Who", people);
  const title = await generated("The shoot", titles);
  const runs = await person(browser, host!);
  const comes = await person(browser, late!);
  await plan(runs, { kind: "Shoot", title });
  await runs.page.getByRole("link", { name: "Open the shoot" }).click();
  await openMore(runs.page);
  await runs.page.getByRole("button", { name: "Create link" }).click();
  const invite = await runs.page
    .getByText(/^\/s\/[0-9a-f]+\?invite=/)
    .textContent();
  await comes.page.goto(invite ?? "");
  await whenAlive(comes.page);

  await runs.page.getByRole("button", { name: "Revoke" }).click();
  await expect(runs.page.getByText("No active links.")).toBeVisible();

  await comes.page
    .getByRole("button", { name: "Accept the invitation" })
    .click();
  // Said on screen, and once more to a screen reader.
  await expect(
    comes.page.getByText("This invitation is no longer valid.").first(),
  ).toBeVisible();
  await runs.page.reload();
  const sheet = runs.page.getByLabel("Call sheet");
  await expect(sheet.getByText(host!, { exact: true })).toBeVisible();
  await expect(sheet.getByText(late!, { exact: true })).toHaveCount(0);
});

test("the calendar file says when and what, as the page does", async ({
  browser,
}) => {
  const [host] = await generated("Who", people);
  const title = await generated("The outing", titles);
  const day = dayFromNow(
    await generated("In how many days", fc.integer({ min: 2, max: 300 })),
  );
  const quarter = await generated(
    "The quarter of an hour",
    fc.integer({ min: 0, max: 95 }),
  );
  const time = [Math.floor(quarter / 4), (quarter % 4) * 15]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  const { page } = await person(browser, host!);
  await page.goto("/new");
  await whenAlive(page);
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("radio", { name: "Already set" }).click();
  await page
    .getByRole("combobox", { name: "Date and time Optional" })
    .fill(day);
  // Enter sends the form, when it comes to that field.
  await page.keyboard.press("Tab");
  await page.getByRole("combobox", { name: "Date and time time" }).fill(time);
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(page.getByText(`at ${time}`).first()).toBeVisible();

  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  await page.getByRole("menuitem", { name: "Download .ics" }).click();
  const file = readFileSync(await (await saving).path(), "utf8").replaceAll(
    "\r\n ",
    "",
  );
  const valueOf = (name: string) =>
    new RegExp(`^${name}:(.*)$`, "m").exec(file)?.[1]?.trimEnd() ?? "";
  expect(valueOf("SUMMARY").replace(/\\(.)/g, "$1")).toBe(title);
  expect(valueOf("DESCRIPTION")).toContain(new URL(page.url()).pathname);
  // The instant in the file, on the clocks of Paris.
  const instant = valueOf("DTSTART").replace(
    /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,
    "$1-$2-$3T$4:$5:$6Z",
  );
  const there = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(instant));
  expect(there).toBe(`${day} ${time}`);
});
