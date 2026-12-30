import type { Server } from "node:http";
import type { Person } from "./people";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import * as fc from "fast-check";
import { startGoogle, tokenBusy, tokenNo } from "./google";
import {
  dayFromNow,
  freeSlots,
  letItPass,
  linkCalendar,
  makeQuickly,
  openOption,
  person,
  plan,
  publish,
  setOwnDate,
  whenAlive,
} from "./people";

/** What happens to a date after it was looked for, and to a list that grows. */

// Several people take part in each, one after the other.
test.describe.configure({ timeout: 60_000 });

let google: Server;
test.beforeAll(async () => {
  google = await startGoogle();
});
test.afterAll(() => {
  google.close();
});

const word = fc.stringMatching(/^[A-Z][a-zéàü]{2,9}$/);
const pair = fc.uniqueArray(word, { minLength: 2, maxLength: 2 });

/** Someone gets busy at other hours, in UTC, than when they were read. */
const fillCalendar = (who: Person, hours: string) => {
  setToken(who, tokenBusy(hours));
};

/** What Google goes by when it answers for someone. */
function setToken({ email }: Person, token: string) {
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "sorties", "--local"],
      "--command",
      `update account set access_token = '${token}' where provider_id = 'google' and user_id = (select id from user where email = '${email}')`,
    ],
    { stdio: "pipe" },
  );
}

const options = ({ page }: Person, choice: string) => openOption(page, choice);

async function join(guest: Person, link: string) {
  await guest.page.goto(link);
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(guest.page.getByText("You are coming.")).toBeVisible();
}

test("who gets busy after the date was chosen is named to everyone", async ({
  browser,
}) => {
  const [hostName, guestName] = await generated("Who", pair);
  const host = await person(browser, hostName!);
  const guest = await person(browser, guestName!);
  const link = await plan(host, { kind: "Outing", title: "Tea" });
  await join(guest, link);
  linkCalendar(host, "4-11");
  linkCalendar(guest, "13-22");
  await host.page.reload();
  await whenAlive(host.page);
  const slot = freeSlots(host.page, 2).first();
  const name = await slot.getAttribute("aria-label");
  await slot.click();
  await host.page.getByRole("button", { name: "Change the date" }).click();
  // It is where it was pressed, for as long as the sortie lasts.
  const pressed = host.page.getByRole("button", { pressed: true });
  await expect(pressed).toHaveCount(2);
  await expect(pressed.first()).toHaveAccessibleName(
    name!.replace(/, \d of \d free$/, ""),
  );
  const clash = "Someone is no longer free";
  await expect(host.page.getByText(clash)).toHaveCount(0);

  fillCalendar(guest, "0-24");
  await options(host, "Read the calendars again");
  await expect(host.page.getByText(clash)).toBeVisible();
  await expect(host.page.getByText(`${guestName!} is now busy`)).toBeVisible();
  // They only learn when, and who else is on the sortie sees it as well.
  await guest.page.reload();
  await expect(guest.page.getByText(clash)).toBeVisible();

  // They can make it after all.
  fillCalendar(guest, "13-22");
  await options(host, "Read the calendars again");
  await expect(host.page.getByText(clash)).toHaveCount(0);
});

/** What each kind of no asks of the person, if there is anything to do. */
const noes = [
  { reason: "insufficientPermissions", says: "tick the box", again: true },
  { reason: "notACalendarUser", says: "no Google Calendar", again: true },
  { reason: "accessNotConfigured", says: "on our side", again: false },
];

test("a time on any week is set by pressing it on the agenda", async ({
  browser,
}) => {
  const { page } = await person(browser, await generated("Who", word), phone());
  await makeQuickly(page, `Walk ${randomUUID()}`);
  await whenAlive(page);
  const weeks = await generated("Weeks on", fc.integer({ min: 0, max: 5 }));
  for (let week = 0; week < weeks; week++) {
    await page.getByRole("button", { name: "The week after" }).tap();
  }
  const agenda = page.getByRole("grid", { name: /Agenda/ });
  const hour = await generated("Hour", fc.integer({ min: 9, max: 22 }));
  const time = `${String(hour).padStart(2, "0")}:00`;
  const slot = agenda
    .getByRole("button", { name: new RegExp(`, ${time}$`) })
    .nth(await generated("Day", fc.integer({ min: 0, max: 6 })));
  const name = await slot.getAttribute("aria-label");
  // Tall enough for a thumb, and no wider than the phone.
  await expectFitForPhone(page);
  await slot.tap();
  await expect(page.getByText("Date set").first()).toBeVisible();
  await expect(page.getByText(`at ${time}`).first()).toBeVisible();

  // The agenda opens again where the date is.
  await page.getByRole("button", { name: "Change the date" }).tap();
  await expect(
    agenda.getByRole("button", { name: name!, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("a refresh keeps the week and the form, and going back closes it", async ({
  browser,
}) => {
  const { page } = await person(browser, await generated("Who", word), phone());
  await makeQuickly(page, `Walk ${randomUUID()}`);
  await whenAlive(page);
  const link = page.url();
  const first = page.getByRole("grid", { name: /Agenda/ }).getByRole("button");
  const after = page.getByRole("button", { name: "The week after" });
  const dayShown = () => first.first().getAttribute("aria-label");
  let day = await dayShown();
  const leaf = async () => {
    await after.tap();
    await expect(first.first()).not.toHaveAttribute("aria-label", day!);
    day = await dayShown();
  };
  const weeks = await generated("Weeks on", fc.integer({ min: 1, max: 4 }));
  for (let week = 0; week < weeks; week++) await leaf();

  await page.getByRole("button", { name: "Invite people" }).tap();
  const field = page.getByRole("combobox", { name: "Who to invite" });
  await expect(field).toBeVisible();
  await page.reload();
  await whenAlive(page);
  await expect(field).toBeVisible();
  await expect(first.first()).toHaveAttribute("aria-label", day!);

  // What was typed is there again after a refresh, and after another form.
  const said = await generated("Notes", word);
  const notes = page.getByRole("textbox", { name: "Notes" });
  await notes.fill(said);
  const guest = await generated(
    "Guest",
    fc.uuid().map((name) => `${name}@example.com`),
  );
  const chosen = page.getByRole("group", { name: "Who to invite" });
  await field.fill(guest);
  await page.getByRole("button", { name: "Add a place" }).tap();
  await expect(field).toHaveCount(0);
  await page.getByRole("button", { name: "Invite people" }).tap();
  await expect(chosen).toContainText(guest);
  await page.reload();
  await whenAlive(page);
  await expect(chosen).toContainText(guest);
  await expect(notes).toHaveValue(said);

  // Closing it leaves the agenda where it was leafed to meanwhile.
  await leaf();
  await page.getByRole("button", { name: "Cancel" }).tap();
  await expect(field).toHaveCount(0);
  await expect(first.first()).toHaveAttribute("aria-label", day!);

  // Cancelled is forgotten.
  await page.getByRole("button", { name: "Invite people" }).tap();
  await expect(field).toBeVisible();
  await expect(chosen).not.toContainText(guest);
  await page.getByRole("button", { name: "Cancel" }).tap();

  // The button of the phone closes the form, not the page.
  await page.getByRole("button", { name: "Add a place" }).tap();
  const place = page.getByRole("button", { name: "Save the place" });
  await expect(place).toBeVisible();
  await page.goBack();
  await expect(place).toHaveCount(0);
  await expect(page).toHaveURL((url) => url.href.startsWith(link));
  await expect(first.first()).toHaveAttribute("aria-label", day!);
});

test("the agenda is walked through with the arrow keys", async ({
  browser,
}) => {
  const { page } = await person(browser, await generated("Who", word));
  await makeQuickly(page, `Walk ${randomUUID()}`);
  await whenAlive(page);
  const times = page.getByRole("grid", { name: /Agenda/ }).getByRole("button");
  const from = await generated("From", fc.integer({ min: 7, max: 97 }));
  await times.nth(from).focus();
  await page.keyboard.press("ArrowDown");
  await expect(times.nth(from + 7)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Date set").first()).toBeVisible();
});

test("whose calendar cannot be read is told why, and what helps", async ({
  browser,
}) => {
  const host = await person(browser, await generated("Who", word));
  await plan(host, { kind: "Outing", title: "Picnic" });
  linkCalendar(host, "4-11");
  const main = host.page.getByRole("main");
  const connect = main.getByRole("button", {
    name: "Connect Google Calendar again",
  });
  for (const { reason, says, again } of noes) {
    setToken(host, tokenNo(reason));
    await host.page.reload();
    await expect(main.getByText(says)).toBeVisible();
    await expect(connect).toHaveCount(again ? 1 : 0);
  }

  // Google does not answer, and then it does.
  setToken(host, tokenNo("backendError"));
  await host.page.reload();
  await whenAlive(host.page);
  await expect(main.getByText("Google did not answer")).toBeVisible();
  fillCalendar(host, "4-11");
  await main.getByRole("button", { name: "Read the calendars again" }).click();
  await expect(main.getByText("Calendar read", { exact: true })).toBeVisible();
  await expect(main.getByText("Google did not answer")).toHaveCount(0);
});

test("the days and the length can be changed, and the times follow", async ({
  browser,
}) => {
  const host = await person(browser, await generated("Who", word));
  const link = await plan(host, { kind: "Outing", title: "Long walk" });
  // Free from 7 to 9 only, in UTC: two hours fit, and four do not.
  linkCalendar(host, "0-7,9-24");
  const days = await generated("How many days", fc.integer({ min: 1, max: 3 }));
  await host.page.reload();
  await whenAlive(host.page);
  await expect(freeSlots(host.page, 1).first()).toBeVisible();

  await options(host, "Change the days");
  await host.page.getByLabel("Number of days").fill(String(days));
  await host.page.getByRole("button", { name: "Look in these days" }).click();
  // Two hours on each of the days, and nothing is said of the others.
  await expect(freeSlots(host.page, 1)).toHaveCount(days * 2);

  await options(host, "Change the days");
  await host.page.getByRole("combobox", { name: "How long" }).click();
  await host.page.getByRole("option", { name: /^4/ }).click();
  await host.page.getByRole("button", { name: "Look in these days" }).click();
  await expect(
    host.page.getByText("No time in these days suits everyone."),
  ).toBeVisible();

  // Only who runs it chooses the days.
  const guest = await person(browser, "Guest");
  await join(guest, link);
  await guest.page
    .getByRole("button", { name: "Options for the date" })
    .click();
  await expect(
    guest.page.getByRole("menuitem", { name: "Read the calendars again" }),
  ).toBeVisible();
  await expect(
    guest.page.getByRole("menuitem", { name: "Change the days" }),
  ).toHaveCount(0);
});

test("who leaves takes their calendar along", async ({ browser }) => {
  const [hostName, guestName] = await generated("Who", pair);
  const host = await person(browser, hostName!);
  const guest = await person(browser, guestName!);
  const link = await plan(host, { kind: "Outing", title: "Cinema" });
  await join(guest, link);
  linkCalendar(host, "4-11");
  linkCalendar(guest, "11-24");
  await host.page.reload();
  // Between them they are busy all day.
  await expect(
    host.page.getByText("No time in these days suits everyone."),
  ).toBeVisible();

  await guest.page.getByRole("button", { name: "Leave" }).click();
  await expect(
    guest.page.getByRole("button", { name: "Join", exact: true }),
  ).toBeVisible();
  await host.page.reload();
  await expect(freeSlots(host.page, 1).first()).toBeVisible();
  await expect(host.page.getByText(guestName!)).toHaveCount(0);
});

test("a list that got long can be searched by title and by status", async ({
  browser,
}) => {
  const host = await person(browser, await generated("Who", word));
  const { page } = host;
  const search = page.getByRole("textbox", { name: "Search a title or place" });
  const titles = await generated(
    "The sorties",
    fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{7,12}$/), {
      minLength: 7,
      maxLength: 7,
    }),
  );
  const rows = page.getByRole("main").getByRole("link", {
    name: new RegExp(titles.join("|")),
  });
  for (const [index, title] of titles.entries()) {
    await makeQuickly(page, title);
    if (index < 5) continue;
    await page.goto("/");
    await expect(rows).toHaveCount(index + 1);
    await expect(search).toHaveCount(index < 6 ? 0 : 1);
  }

  const wanted = await generated("The one", fc.constantFrom(...titles));
  await whenAlive(page);
  await search.fill(wanted.toUpperCase());
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(wanted);
  await search.fill(randomUUID());
  await expect(page.getByText("No sortie matches this search.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(rows).toHaveCount(titles.length);
});

test("an outing is never on the page of who runs it", async ({ browser }) => {
  const host = await person(browser, await generated("Who", word));
  const [title, name] = [`Outing ${randomUUID()}`, `Shoot ${randomUUID()}`];
  const handle = await publish(host);
  await plan(host, { kind: "Outing", title });
  // One they shoot themselves has nobody to accept it.
  await plan(host, { kind: "Shoot", title: name });

  const visitor = await (await ownBrowser(browser)).newPage();
  await visitor.goto(`/${handle}`);
  await expect(visitor.getByText(name)).toBeVisible();
  await expect(visitor.getByText(title)).toHaveCount(0);
});

test("an outing is over once its day has passed, and nobody says so", async ({
  browser,
}) => {
  const [hostName, guestName] = await generated("Who", pair);
  const host = await person(browser, hostName!);
  const guest = await person(browser, guestName!);
  const title = `Outing ${randomUUID()}`;
  const link = await plan(host, { kind: "Outing", title });
  await join(guest, link);
  await setOwnDate(host.page, dayFromNow(1), "14:30");
  await expect(
    host.page.getByRole("button", { name: /done|move to/i }),
  ).toHaveCount(0);

  letItPass(title);
  for (const { page } of [host, guest]) {
    await page.goto("/");
    await expect(
      page.getByRole("link").filter({ hasText: title }),
    ).toContainText("Done");
    await page.goto(link);
    await expect(page.getByText("Done", { exact: true })).toBeVisible();
    await whenAlive(page);
    // Its files come first now, and nobody has to find each other any more.
    await expect(page.getByRole("region", { name: "Files" })).toBeVisible();
    await expect(page.getByText("On the day")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Invite people|Add to calendar/ }),
    ).toHaveCount(0);
  }

  // Another date brings it back.
  await host.page.goto(link);
  await whenAlive(host.page);
  await host.page.getByRole("button", { name: "Change the date" }).click();
  await setOwnDate(host.page, dayFromNow(3), "14:30");
  await expect(host.page.getByText("Done", { exact: true })).toHaveCount(0);
});
