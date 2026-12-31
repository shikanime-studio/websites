import type { SubjectCard } from "@shikanime-studio/sdk/subjects";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { dayFromNow, person } from "../testings/people";
import { reiyaPort, startReiya } from "../testings/reiya";

const known = new Map<string, SubjectCard>();
let reiya: Server;
test.beforeAll(async () => {
  reiya = await startReiya(known);
});
test.afterAll(() => {
  reiya.close();
});
test.use({ viewport: { width: 390, height: 844 } });

const SHARED = /\/s\/[0-9a-f]{24}$/;

/** A convention nobody has heard of before, open on these days from now. */
function announce(from: number, to: number) {
  const id = randomUUID().slice(0, 8);
  const slug = `fair-${id}`;
  const card = {
    kind: "Convention",
    title: `Fair ${id}`,
    path: `/events/${slug}`,
    days: { from: dayFromNow(from), to: dayFromNow(to) },
    place: `Hall ${id}`,
    timezone: "Europe/Paris",
    point: { lat: 48.97, lng: 2.52 },
    notes: [],
    facts: [{ label: `Circle ${id}`, value: "1 item" }],
    pictures: {
      label: "Merch there",
      items: [{ title: `Print ${id}`, image: null }],
    },
  } satisfies SubjectCard;
  known.set(slug, card);
  return {
    ...card,
    slug,
    address: `/?about=reiya:${slug}`,
    booth: `Circle ${id}`,
    print: `Print ${id}`,
  };
}

test("a convention becomes an outing with friends, and shows on it", async ({
  browser,
}) => {
  const fair = announce(20, 22);
  const { page } = await person(browser, "Mina");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(fair.address);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.title);
  // The address is plain again, so a refresh keeps what was changed since.
  await expect(page).toHaveURL("/");
  const title = `With friends ${randomUUID()}`;
  await page.getByLabel("Title").fill(title);
  await page.reload();
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await whenAlive(page);

  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(main.locator("dl").first()).toContainText(fair.place);

  // Whoever has the link sees the convention, without an account.
  const visitor = await (await ownBrowser(browser)).newPage();
  await visitor.goto(page.url());
  const panel = visitor.getByRole("region", { name: "What it's about" });
  await expect(panel).toContainText(fair.title);
  await expect(panel).toContainText(fair.booth);
  await expect(panel).toContainText(fair.print);
  const away = panel.getByRole("link", { name: "See it in Reiya" });
  await expect(away).toHaveAttribute(
    "href",
    `http://localhost:${String(reiyaPort)}/events/${fair.slug}`,
  );
  // It leaves the app, so it is marked.
  await expect(away).toHaveAttribute("data-leaving");
});

test("a sortie follows its convention when Reiya changes the days", async ({
  browser,
}) => {
  const fair = announce(20, 20);
  const { page } = await person(browser, "Sora");
  await page.goto(fair.address);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.title);
  await whenAlive(page);
  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
  const panel = page.getByRole("region", { name: "What it's about" });
  await expect(panel).toContainText(fair.title);
  known.set(fair.slug, { ...fair, days: null, notes: ["Dates to come"] });
  await page.reload();
  await expect(panel).toContainText("Dates to come");
});

test("a sortie to a convention made without a connection keeps it", async ({
  browser,
}) => {
  const fair = announce(20, 22);
  const { page } = await person(browser, "Nao");
  await page.goto(fair.address);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.title);
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Get the link" }).click();
  const waiting = page.getByText("Waiting to be sent");
  await expect(waiting).toBeVisible();

  await page.context().setOffline(false);
  await expect(waiting).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole("link", { name: fair.title }).click();
  await expect(
    page.getByRole("region", { name: "What it's about" }),
  ).toContainText(fair.booth);
});

test("a convention can be left out, and none is made up", async ({
  browser,
}) => {
  const fair = announce(5, 6);
  const past = announce(-6, -5);
  const { page } = await person(browser, "Yui");
  await page.goto(fair.address);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.title);
  await whenAlive(page);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText(fair.title, { exact: true })).toHaveCount(0);
  await page.getByLabel("Title").fill("Mine");

  for (const [address, words] of [
    [past.address, `${past.title} is over.`],
    ["/?about=reiya:nobody-knows", "Reiya does not know this any more."],
  ] as const) {
    await page.goto(address);
    await expect(page.getByText(words).first()).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Mine");
  }
});

test("someone signed out keeps the convention on the way to sign in", async ({
  page,
}) => {
  const fair = announce(5, 6);
  await page.goto(fair.address);
  await expect(
    page.getByRole("button", { name: "Continue with Shikanime Studio" }),
  ).toBeVisible();
  await expect(page).toHaveURL(fair.address);
});
