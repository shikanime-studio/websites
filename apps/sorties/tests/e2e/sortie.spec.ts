import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import * as fc from "fast-check";
import { startGoogle } from "../testings/google";
import {
  dayFromNow,
  freeSlots,
  idOfSortie,
  linkCalendar,
  makePhotoshoot,
  makeQuickly,
  person,
  plan,
  setOwnDate,
} from "../testings/people";

let google: Server;
test.beforeAll(async () => {
  google = await startGoogle();
});
test.afterAll(() => {
  google.close();
});

test("a visitor finds out what it is for", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Sorties/);
  await expect(
    page.getByRole("heading", { level: 1, name: "A date everyone has free." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Shikanime Studio" }),
  ).toBeVisible();
  await whenAlive(page);
  expect(errors).toEqual([]);
});

test("one question makes a sortie, and its link is the next thing to send", async ({
  browser,
}) => {
  const host = await person(browser, "Hana");
  const guest = await person(browser, "Jun");
  const { page } = host;
  const title = `Outing ${randomUUID()}`;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await whenAlive(page);
  // Without a name there is nothing to send.
  const send = page.getByRole("button", { name: "Get the link" });
  const place = await send.boundingBox();
  await send.click();
  await expect(
    page.getByRole("main").getByText("This field is required."),
  ).toBeVisible();
  // The button stays where it was pressed.
  expect(await send.boundingBox()).toEqual(place);
  await makeQuickly(page, title);

  const link = page.getByRole("button", { name: "Copy link" });
  await expect(link).toBeInViewport();
  const top = async (name: string) =>
    (await page.getByRole("region", { name }).boundingBox())!.y;
  expect(await top("The link")).toBeLessThan(await top("When and where"));

  // The date and the place are one step, and who comes is after it.
  const step = page.getByRole("region", { name: "When and where" });
  await expect(step.getByRole("button", { name: "Add a place" })).toBeVisible();
  await expect(
    step.getByRole("button", { name: "Connect my Google Calendar" }),
  ).toBeVisible();
  expect(await top("When and where")).toBeLessThan(await top("Who is coming"));

  // Once someone has joined, finding the date comes first.
  await guest.page.goto(page.url());
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(guest.page.getByText("You are coming.")).toBeVisible();
  await page.reload();
  await expect(link).toBeVisible();
  expect(await top("The link")).toBeGreaterThan(await top("When and where"));
});

test("copying the link says whether it worked, each time", async ({
  browser,
}) => {
  const { page } = await person(browser, "Nao");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await whenAlive(page);
  await makeQuickly(page, `Outing ${randomUUID()}`);
  const button = (name: string) => page.getByRole("button", { name });

  await button("Copy link").click();
  await expect(button("Copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    page.url(),
  );

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("No"));
  });
  await button("Copy link").click();
  await expect(button("Could not copy")).toBeVisible();
  // It can be tried again.
  await expect(button("Copy link")).toBeVisible();
});

test("a place can be added after the link is made, by who runs it", async ({
  browser,
}) => {
  const host = await person(browser, "Mei");
  const guest = await person(browser, "Ryo");
  const { page } = host;
  const label = `Garden ${randomUUID()}`;
  await page.route("**/api/places?**", (route) =>
    route.fulfill({ json: { places: [{ label, lat: 48.85, lon: 2.35 }] } }),
  );
  await makeQuickly(page, "Tea in the garden");
  await expect(page.getByText("No place yet")).toBeVisible();
  await page.getByRole("button", { name: "Add a place" }).click();
  const field = page.getByRole("combobox", { name: "Location" });
  await field.fill("Garden");
  await page.getByRole("option", { name: label }).click();
  await page.getByRole("button", { name: "Save the place" }).click();
  await expect(
    page.getByRole("button", { name: "Change the place" }),
  ).toBeVisible();
  await expect(page.getByText(label)).toBeVisible();

  await guest.page.goto(page.url());
  await expect(guest.page.getByText(label)).toBeVisible();
  await expect(guest.page.getByRole("button", { name: /place/ })).toHaveCount(
    0,
  );
});

test("the start asks one thing", async ({ browser }) => {
  const { page } = await person(browser, "Nami");
  const start = page.getByRole("main").locator("form");
  await page.goto("/");
  await whenAlive(page);
  await expect(start.getByRole("textbox")).toHaveCount(1);
  await expect(start.getByRole("button")).toHaveCount(1);
  await expect(start.getByRole("radio")).toHaveCount(0);
  await expect(start.getByRole("link")).toHaveCount(0);

  // Links to the forms that were there open the start page.
  await page.goto("/new?kind=shoot&for=!");
  await expect(page).toHaveURL("/");
  await expect(start.getByRole("textbox")).toHaveCount(1);
  await expect(start.getByRole("button")).toHaveCount(1);
});

test("an outing gets its notes on its page", async ({ browser }) => {
  const host = await person(browser, "Nami");
  const guest = await person(browser, "Jun");
  const { page } = host;
  await page.setViewportSize({ width: 390, height: 844 });
  const notes = await generated(
    "The notes",
    fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/),
  );
  await makeQuickly(page, "Lanterns");
  const save = page.getByRole("button", { name: "Save the notes" });
  // There is nothing to save until something is written.
  await expect(save).toHaveCount(0);
  await page.getByRole("textbox", { name: "Notes" }).fill(notes);
  await save.click();
  await expect(page.getByText("The notes are saved.").first()).toBeVisible();
  await expect(save).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Notes" })).toHaveCount(1);

  await guest.page.goto(page.url());
  await expect(guest.page.getByRole("region", { name: "Notes" })).toContainText(
    notes,
  );
  await expect(
    guest.page.getByRole("button", { name: "Invite people" }),
  ).toHaveCount(0);
});

test("friends find a date that suits their calendars", async ({ browser }) => {
  const host = await person(browser, "Aiko");
  const guest = await person(browser, "Ren");
  const link = await plan(host, {
    title: "Picnic by the river",
    guests: "hana@example.com",
  });

  // Nobody shared a calendar: no time may be said to be free.
  await expect(host.page.getByText("Press a time to set")).toBeVisible();
  await expect(host.page.getByRole("button", { name: /\d free$/ })).toHaveCount(
    0,
  );

  // Someone with the link sees the plan, and nobody's address or calendar.
  await guest.page.goto(link);
  // Who invites them comes first, and the way to join with it.
  const invitation = guest.page.getByRole("region", {
    name: "Aiko invites you",
  });
  await expect(
    invitation.getByRole("button", { name: "Join", exact: true }),
  ).toBeVisible();
  await expect(
    guest.page.getByRole("button", { name: "Connect my Google Calendar" }),
  ).toHaveCount(0);
  // Their own address is in the menu of their account, and nowhere else.
  expect(await guest.page.content()).not.toContain("hana@example.com");
  expect(await guest.page.getByRole("main").innerHTML()).not.toContain(
    "@example.com",
  );

  await whenAlive(guest.page);
  await invitation.getByRole("button", { name: "Join", exact: true }).click();
  await expect(guest.page.getByText("You are coming.")).toBeVisible();
  await expect(invitation).toHaveCount(0);

  // Busy from 4 to 11 and from 13 to 22, in UTC: free together over lunch only.
  await linkCalendar(host, "4-11", { canWrite: true });
  await linkCalendar(guest, "13-22");
  await host.page.reload();
  await expect(host.page.getByText("2 of 3 calendars read")).toBeVisible();
  const free = freeSlots(host.page, 2);
  // 11 to 13 in UTC, as Paris has it in winter or in summer.
  await expect(free.first()).toHaveAccessibleName(/, 1[23]:00,/);

  await host.page.getByLabel(/Write it in my Google Calendar/).click();
  await free.first().click();
  await expect(
    host.page.getByText("Google has sent the invitations").first(),
  ).toBeVisible();
  await expect(host.page.getByText("Date set").first()).toBeVisible();
  // The planner gives way to the date, and is a press away.
  await expect(host.page.getByText("2 of 3 calendars read")).toHaveCount(0);
  await host.page.getByRole("button", { name: "Change the date" }).click();
  await expect(
    host.page.getByRole("button", { pressed: true }).first(),
  ).toBeVisible();

  // The guest sees the date, and cannot change it.
  await guest.page.reload();
  await expect(guest.page.getByText("Date set").first()).toBeVisible();
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "See who is free" }).click();
  await expect(guest.page.getByText("2 of 3 calendars read")).toBeVisible();
  await expect(guest.page.getByRole("table")).toBeVisible();
  await expect(
    guest.page.getByRole("button", { name: /\d free$/ }),
  ).toHaveCount(0);

  // Both find it on their own list.
  for (const { page } of [host, guest]) {
    await page.goto("/");
    await expect(page.getByText("Picnic by the river")).toBeVisible();
    await expect(page.getByText("Date set").first()).toBeVisible();
  }

  await guest.page.goto(link);
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "Leave" }).click();
  await expect(
    guest.page.getByRole("button", { name: "Join", exact: true }),
  ).toBeVisible();
});

test("a browser that knows no position says so beside the key", async ({
  browser,
}) => {
  const host = await person(browser, "Aiko");
  const link = await plan(host, { title: "Harbour walk" });
  await host.page.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, "geolocation");
  });
  await host.page.goto(link);
  await whenAlive(host.page);
  const share = host.page.getByRole("button", { name: "Share where I am" });
  await expect(share).toBeDisabled();
  await expect(share).toHaveAccessibleDescription(/cannot tell where you are/);
  await host.page.getByRole("button", { name: "Not in this browser" }).click();
  await expect(
    host.page
      .getByRole("dialog", { name: "This browser cannot tell where you are." })
      .getByText(/Open this page in another browser/),
  ).toBeVisible();
});

test("every part of a sortie is on its page, whatever the day", async ({
  browser,
}) => {
  const { page } = await person(browser, "Mika");
  const days = await generated(
    "In how many days",
    fc.integer({ min: 1, max: 300 }),
  );
  const part = (name: string) => page.getByRole("region", { name });
  for (const day of [days, 0]) {
    await makeQuickly(page, `In ${String(day)} days`);
    await setOwnDate(page, dayFromNow(day), "23:45");
    for (const name of ["Notes", "Files", "On the day"]) {
      await expect(part(name)).toBeVisible();
    }
    // Each has its own drawing, which is not read out.
    const heads = page.getByRole("main").locator(".studio-panel__label");
    await expect(heads.filter({ hasNot: page.locator("svg") })).toHaveCount(0);
  }
});

test("a photoshoot from before is a sortie like any other", async ({
  browser,
}) => {
  const host = await person(browser, "Mika");
  const client = await person(browser, "Sora");
  const cast = await person(browser, "Ren");
  const title = `Kept ${randomUUID()}`;
  const link = await plan(host, { title });
  await makePhotoshoot(title, client, cast);

  for (const { page } of [host, client, cast]) {
    // All of them still have it, and it is over, as they said then.
    await page.goto("/");
    const row = page.getByRole("link").filter({ hasText: title });
    await expect(row).toContainText("Done");
    await row.click();
    await expect(page).toHaveURL(link);
    await expect(
      page
        .getByRole("region", { name: "Photos" })
        .getByRole("img", { name: "Photo 1" }),
    ).toBeAttached();
    await expect(page.getByRole("region", { name: "Files" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Who is coming" }),
    ).toContainText(cast.name);
  }

  // Its old address, as in news that was told then, leads to its page.
  const id = await idOfSortie(title);
  await host.page.goto(`/sorties/${id}`);
  await expect(host.page).toHaveURL(link);
});

for (const scheme of ["light", "dark"] as const) {
  test(`a sortie fits on a phone, in ${scheme}`, async ({ browser }) => {
    const host = await person(browser, "Nao");
    await linkCalendar(host, "8-10");
    await host.page.emulateMedia({ colorScheme: scheme });
    await host.page.setViewportSize({ width: 390, height: 844 });
    await plan(host, { title: "Museum and ramen" });
    await expect(
      host.page.getByRole("button", { name: /\d free$/ }).first(),
    ).toBeVisible();
    for (const path of ["", "/"]) {
      if (path) await host.page.goto(path);
      await whenAlive(host.page);
      const tooWide = await host.page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(tooWide, path).toBeLessThanOrEqual(0);
      // A panel hides what is wider than itself, and a choice shortens its own
      // words, so the page is no wider in either case.
      const cutOff = await host.page
        .getByRole("radiogroup")
        .evaluateAll((groups) =>
          groups
            .flatMap((group) => [group, ...group.querySelectorAll("*")])
            .filter((part) => part.scrollWidth > part.clientWidth + 1)
            .map((part) => part.textContent),
        );
      expect(cutOff, path).toEqual([]);
    }
  });
}

test("the page has its parts in the order of the moment", async ({
  browser,
}) => {
  const { page } = await person(browser, "Mei");
  await page.setViewportSize({ width: 390, height: 844 });
  /** The parts on the page, as someone who listens to it hears them. */
  const parts = () =>
    page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents();
  await makeQuickly(page, "Lanterns");
  // The link is there once it is known whose sortie it is.
  await expect
    .poll(parts)
    .toEqual([
      "The link",
      "When and where",
      "Who is coming",
      "Notes",
      "Files",
      "On the day",
    ]);

  await setOwnDate(page, dayFromNow(0), "23:45");
  await page.reload();
  await whenAlive(page);
  await expect
    .poll(async () => (await parts()).slice(0, 4))
    .toEqual(["On the day", "The link", "When and where", "Who is coming"]);
  // A wide screen has the same one below the other.
  await page.setViewportSize({ width: 1280, height: 900 });
  const boxes = await Promise.all(
    ["On the day", "The link", "When and where", "Who is coming"].map((name) =>
      page.getByRole("region", { name, exact: true }).boundingBox(),
    ),
  );
  const tops = boxes.map((box) => box!.y);
  expect(tops).toEqual(tops.toSorted((a, b) => a - b));
  expect(new Set(boxes.map((box) => box!.x)).size).toBe(1);
});
