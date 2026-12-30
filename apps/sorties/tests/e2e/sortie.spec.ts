import type { Server } from "node:http";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { startGoogle } from "./google";
import {
  dayFromNow,
  letItPass,
  linkCalendar,
  makeQuickly,
  openMore,
  openShoot,
  person,
  plan,
  publish,
  setOwnDate,
  whenAlive,
} from "./people";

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
  await page.getByRole("button", { name: "Get the link" }).click();
  await expect(
    page.getByRole("main").getByText("This field is required."),
  ).toBeVisible();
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

test("the start asks one thing, and a link can say more", async ({
  browser,
}) => {
  const { page } = await person(browser, "Nami");
  const start = page.getByRole("main").locator("form");
  await page.goto("/");
  await whenAlive(page);
  await expect(start.getByRole("textbox")).toHaveCount(1);
  await expect(start.getByRole("button")).toHaveCount(1);
  await expect(start.getByRole("radio")).toHaveCount(0);
  await expect(start.getByRole("link")).toHaveCount(0);

  // Links to the form that was there open the start page, and say it once.
  // What is no handle asks nobody.
  await page.goto("/new?kind=shoot&for=!");
  await expect(start.getByText("Photoshoot")).toBeVisible();
  await expect(page).toHaveURL("/");
  await whenAlive(page);
  await start.getByRole("button", { name: "Remove" }).click();
  await page.reload();
  await expect(start.getByRole("textbox")).toBeVisible();
  await expect(start.getByText("Photoshoot")).toHaveCount(0);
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
  await openMore(page);
  await page.getByRole("textbox", { name: "Notes" }).fill(notes);
  await page.getByRole("button", { name: "Save the notes" }).click();
  await expect(page.getByRole("region", { name: "Brief" })).toContainText(
    notes,
  );

  await guest.page.goto(page.url());
  await expect(guest.page.getByText(notes)).toBeVisible();
  await expect(
    guest.page.getByRole("button", { name: "Invite people" }),
  ).toHaveCount(0);
});

test("friends find a date that suits their calendars", async ({ browser }) => {
  const host = await person(browser, "Aiko");
  const guest = await person(browser, "Ren");
  const link = await plan(host, {
    kind: "Outing",
    title: "Picnic by the river",
    guests: "hana@example.com",
  });

  // Nobody shared a calendar: no time may be offered.
  await expect(host.page.getByText("Free times show here once")).toBeVisible();
  await expect(host.page.getByRole("button", { name: "Choose" })).toHaveCount(
    0,
  );

  // Someone with the link sees the plan, and nobody's address or calendar.
  await guest.page.goto(link);
  // Who invites them comes first, and what is asked of them with it.
  const invitation = guest.page.getByRole("region", {
    name: "Aiko invites you",
  });
  await expect(invitation).toContainText("Join, and help find a date.");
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
  linkCalendar(host, "4-11", { canWrite: true });
  linkCalendar(guest, "13-22");
  await host.page.reload();
  await expect(host.page.getByText("2 of 3 calendars read")).toBeVisible();
  const openings = host.page.getByRole("listitem").filter({
    has: host.page.getByRole("button", { name: "Choose" }),
  });
  await expect(openings.first()).toBeVisible();
  const offered = await openings.first().textContent();
  // 11 to 13 in UTC, as Paris has it in winter or in summer.
  expect(offered).toMatch(/12:00.*14:00|13:00.*15:00/s);

  await host.page.getByLabel(/Write it in my Google Calendar/).click();
  await openings.first().getByRole("button", { name: "Choose" }).click();
  await expect(
    host.page.getByText("Google has sent the invitations").first(),
  ).toBeVisible();
  await expect(host.page.getByText("Date set").first()).toBeVisible();
  // The planner gives way to the date, and is a press away.
  await expect(host.page.getByText("2 of 3 calendars read")).toHaveCount(0);
  await host.page.getByRole("button", { name: "Change the date" }).click();
  await expect(host.page.getByText("Chosen", { exact: true })).toBeVisible();

  // The guest sees the date, and cannot change it.
  await guest.page.reload();
  await expect(guest.page.getByText("Date set").first()).toBeVisible();
  await whenAlive(guest.page);
  await guest.page.getByRole("button", { name: "See who is free" }).click();
  await expect(guest.page.getByText("2 of 3 calendars read")).toBeVisible();
  await expect(guest.page.getByRole("button", { name: "Choose" })).toHaveCount(
    0,
  );

  // Both find it on their own list.
  for (const { page } of [host, guest]) {
    await page.goto("/");
    await expect(page.getByText("Picnic by the river")).toBeVisible();
    await expect(page.getByText("Outing · Date set")).toBeVisible();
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
  const link = await plan(host, { kind: "Outing", title: "Harbour walk" });
  await host.page.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, "geolocation");
  });
  await host.page.goto(link);
  await whenAlive(host.page);
  await openMore(host.page);
  const share = host.page.getByRole("button", { name: "Share where I am" });
  await expect(share).toBeDisabled();
  await expect(share).toHaveAccessibleDescription(/cannot tell where you are/);
  await host.page.getByRole("button", { name: "Doesn't work here" }).click();
  await expect(
    host.page
      .getByRole("dialog", { name: "This browser cannot tell where you are." })
      .getByText(/Open this page in another browser/),
  ).toBeVisible();
});

test("a position goes when its owner leaves the page", async ({ browser }) => {
  const host = await person(browser, "Aiko");
  const link = await plan(host, { kind: "Outing", title: "Lantern walk" });
  const context = host.page.context();
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 48.8584, longitude: 2.2945 });
  const shown = async () => {
    const answer = await context.request.get(
      `/api/share/${link.split("/").at(-1)}/location`,
    );
    const { locations } = (await answer.json()) as { locations: unknown[] };
    return locations.length;
  };
  const share = async (page: typeof host.page) => {
    await page.goto(link);
    await whenAlive(page);
    await openMore(page);
    await page.getByRole("button", { name: "Share where I am" }).click();
    await expect.poll(shown).toBe(1);
  };

  await share(host.page);
  await host.page.getByRole("button", { name: "Stop sharing" }).click();
  await expect.poll(shown).toBe(0);

  // To another page of the app.
  await share(host.page);
  await host.page.getByRole("link", { name: "Home" }).first().click();
  await expect(host.page).toHaveURL(/\/$/);
  await expect.poll(shown).toBe(0);

  // Browsers do not promise to deliver what a closing page sends, so this
  // looks at what it sent. The position expires if that got lost.
  await host.page.addInitScript(() => {
    const send = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (address, body) => {
      localStorage.setItem("last-beacon", `${String(address)} ${String(body)}`);
      return send(address, body);
    };
  });
  await share(host.page);
  await host.page.goto("/profile");
  expect(
    await host.page.evaluate(() => localStorage.getItem("last-beacon")),
  ).toBe(`/api/share/${link.split("/").at(-1)}/location {"stop":true}`);
});

test("photos and files wait for the day of a shoot", async ({ browser }) => {
  const { page } = await person(browser, "Mika");
  const days = await generated(
    "In how many days",
    fc.integer({ min: 1, max: 300 }),
  );
  for (const day of [days, 0]) {
    await makeQuickly(page, `Shoot in ${String(day)} days`, "Shoot");
    await setOwnDate(page, dayFromNow(day), "23:45");
    await openShoot(page);
    const more = page.getByRole("button", { name: /^More/ });
    await expect(more).toBeVisible();
    for (const name of ["Photos", "Files"]) {
      const part = page.getByRole("region", { name });
      if (day === 0) await expect(part).toBeVisible();
      else {
        await expect(part).toBeHidden();
        await expect(more).toContainText(name);
      }
    }
  }
});

test("a photographer runs a shoot up to its photos", async ({ browser }) => {
  const photographer = await person(browser, "Mika");
  const cosplayer = await person(browser, "Sora");
  const title = `Portraits ${randomUUID()}`;
  await plan(photographer, { kind: "Shoot", title });
  await openShoot(photographer.page);
  await photographer.page.waitForURL(/\/sorties\/[\w-]+$/);
  // The page before it has a planner too, and stays until this one is ready.
  await expect(
    photographer.page.getByRole("button", { name: "Edit characters" }),
  ).toBeVisible();

  // A time of one's own needs no calendar.
  await photographer.page
    .getByRole("combobox", { name: "Or set a time yourself", exact: true })
    .fill(dayFromNow(3));
  await photographer.page.keyboard.press("Enter");
  await photographer.page
    .getByRole("textbox", { name: "Or set a time yourself time" })
    .fill("14:30");
  await photographer.page.keyboard.press("Enter");
  await photographer.page
    .getByRole("button", { name: "Set this time" })
    .click();
  await expect(photographer.page.getByText(/at 14:30/).first()).toBeVisible();

  // The cosplayer takes a place on the call sheet by an invitation link.
  await openMore(photographer.page);
  await photographer.page.getByRole("button", { name: "Create link" }).click();
  await expect(
    photographer.page.getByRole("button", { name: "Revoke" }),
  ).toBeVisible();
  const invite = await photographer.page
    .getByText(/^\/s\/[0-9a-f]+\?invite=/)
    .textContent();
  await cosplayer.page.goto(invite ?? "");
  await whenAlive(cosplayer.page);
  await cosplayer.page
    .getByRole("button", { name: "Accept the invitation" })
    .click();
  await expect(cosplayer.page.getByText("You are coming.")).toBeVisible();

  letItPass(title);
  await photographer.page.reload();
  await expect(
    photographer.page.getByText("Shoot completed").first(),
  ).toBeVisible();
  await whenAlive(photographer.page);
  await photographer.page.locator('input[type="file"]').setInputFiles({
    name: "portrait.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(
    photographer.page.getByRole("img", { name: /^Shoot [\da-f-]{36}$/ }),
  ).toBeVisible();

  // Whose room is full decides what the photographer reads.
  for (const [room, words] of [
    ["person", /take up all of your 1 GB/],
    ["everyone", /has no room for more photos/],
  ] as const) {
    await photographer.page.route("**/api/sorties/*/photos", (route) =>
      route.fulfill({ status: 507, json: { room } }),
    );
    await photographer.page.locator('input[type="file"]').setInputFiles({
      name: "one-more.png",
      mimeType: "image/png",
      buffer: Buffer.from("one more"),
    });
    await expect(
      photographer.page
        .getByRole("region", { name: "Notifications" })
        .getByText(words),
    ).toBeVisible();
    await photographer.page.unroute("**/api/sorties/*/photos");
  }

  // The photos are what delivers a shoot, not a button.
  await expect(
    photographer.page.locator("header").getByText("Photos delivered").first(),
  ).toBeVisible();

  // The cast sees the shoot and its photos, and cannot run it.
  await cosplayer.page.goto(photographer.page.url());
  const photo = cosplayer.page.getByRole("img", {
    name: /^Shoot [\da-f-]{36}$/,
  });
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1);
  await expect(
    cosplayer.page.getByLabel("Call sheet").getByText("Sora"),
  ).toBeVisible();
  await expect(
    cosplayer.page.getByRole("button", { name: "Edit characters" }),
  ).toHaveCount(0);
});

test("a request shows on the photographer's page once it is accepted", async ({
  browser,
}) => {
  const photographer = await person(browser, "Mika");
  const client = await person(browser, "Sora");
  const visitor = await (await ownBrowser(browser)).newPage();
  const handle = `mika-${randomUUID().slice(0, 8)}`;
  const title = `Request ${randomUUID()}`;
  await photographer.page.goto("/profile");
  await whenAlive(photographer.page);
  await photographer.page
    .getByRole("textbox", { name: /^Handle/ })
    .fill(handle);
  await photographer.page.getByLabel("Headline").fill("Portraits");
  await photographer.page.getByRole("button", { name: "Save profile" }).click();
  await expect(photographer.page.getByText("Saved.")).toBeVisible();

  await plan(client, { kind: "Shoot", title, asks: handle });
  await visitor.goto(`/${handle}`);
  await expect(visitor.getByText("Portraits")).toBeVisible();
  await expect(visitor.getByText(title)).toHaveCount(0);

  await photographer.page.goto("/");
  await photographer.page.getByRole("link", { name: title }).click();
  await photographer.page
    .getByRole("button", { name: "Accept the request" })
    .click();
  await expect(
    photographer.page.getByRole("button", { name: "Accept the request" }),
  ).toHaveCount(0);
  await visitor.reload();
  await expect(visitor.getByText(title)).toBeVisible();
});

test("a cosplayer asks a photographer for a shoot", async ({ browser }) => {
  const cosplayer = await person(browser, "Sora");
  const photographer = await person(browser, "Mika");
  const { page } = cosplayer;
  const asks = await publish(photographer);
  // Nobody has named these before the first request, someone has by the second.
  const id = randomUUID().slice(0, 8);
  const [hero, extra] = [`Hero ${id}`, `Extra ${id}`];

  for (const title of ["First request", "Second request"]) {
    await plan(cosplayer, { kind: "Shoot", title, asks });
    await openShoot(page);
    await page.getByRole("button", { name: "Edit characters" }).click();
    const characters = page.getByLabel("Characters");
    for (const [typed, name] of [
      [`${hero} — Series ${id}`, hero],
      [extra, extra],
    ] as const) {
      await characters.fill(typed);
      await page.getByRole("button", { name: `Add “${name}”` }).click();
    }
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText(`${hero} (Series ${id}), ${extra}`),
    ).toBeVisible();
  }

  for (const title of ["First request", "Second request"]) {
    await photographer.page.goto("/");
    await photographer.page.getByRole("link", { name: title }).first().click();
    await expect(
      photographer.page.getByText(`${hero} (Series ${id}), ${extra}`),
    ).toBeVisible();
    const sheet = photographer.page.getByLabel("Call sheet");
    await expect(sheet.getByText("Mika")).toBeVisible();
    await expect(sheet.getByText("Sora")).toBeVisible();
  }
});

test("a handle cannot be taken from someone else", async ({ browser }) => {
  const first = await person(browser, "Yui");
  const second = await person(browser, "Kai");
  const handle = `yui-${String(Date.now())}`;
  for (const [someone, headline] of [
    [first, "Portraits in Paris"],
    [second, "Not Yui"],
  ] as const) {
    await someone.page.goto("/profile");
    await whenAlive(someone.page);
    await someone.page.getByRole("textbox", { name: /^Handle/ }).fill(handle);
    await someone.page.getByLabel("Headline").fill(headline);
    await someone.page.getByRole("button", { name: "Save profile" }).click();
    await expect(
      someone.page.getByText(
        someone === first ? "Saved." : "This handle is taken",
      ),
    ).toBeVisible();
  }
  await first.page.goto(`/${handle}`);
  await expect(first.page.getByText("Portraits in Paris")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`a sortie fits on a phone, in ${scheme}`, async ({ browser }) => {
    const host = await person(browser, "Nao");
    linkCalendar(host, "8-10");
    await host.page.emulateMedia({ colorScheme: scheme });
    await host.page.setViewportSize({ width: 390, height: 844 });
    await plan(host, { kind: "Outing", title: "Museum and ramen" });
    await expect(
      host.page.getByRole("button", { name: "Choose" }).first(),
    ).toBeVisible();
    for (const path of ["", "/", "/profile"]) {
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
    .toEqual(["The link", "When and where", "Who is coming"]);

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
