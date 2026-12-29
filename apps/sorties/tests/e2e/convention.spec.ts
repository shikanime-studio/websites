import type { Server } from "node:http";
import type { ConventionType } from "../../src/lib/convention/convention";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { dayFromNow, person, whenAlive } from "./people";
import { reiyaPort, startReiya } from "./reiya";

const known = new Map<string, ConventionType>();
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
function announce(from: number, to: number): ConventionType {
  const id = randomUUID().slice(0, 8);
  const convention: ConventionType = {
    slug: `fair-${id}`,
    name: `Fair ${id}`,
    days: { from: dayFromNow(from), to: dayFromNow(to) },
    place: `Hall ${id}`,
    timezone: "Europe/Paris",
    point: { lat: 48.97, lng: 2.52 },
    booths: [{ id: 1, name: `Circle ${id}`, itemCount: 1 }],
    merch: [{ id: 1, title: `Print ${id}`, images: [] }],
  };
  known.set(convention.slug, convention);
  return convention;
}

test("a convention becomes an outing with friends, and shows on it", async ({
  browser,
}) => {
  const fair = announce(20, 22);
  const { page } = await person(browser, "Mina");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/?convention=${fair.slug}`);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.name);
  await expect(page.getByRole("radio", { name: "Outing" })).toBeChecked();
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
  await expect(main.locator("dl").first()).toContainText(fair.place ?? "");

  // Whoever has the link sees the convention, without an account.
  const visitor = await (await ownBrowser(browser)).newPage();
  await visitor.goto(page.url());
  const panel = visitor.getByRole("region", { name: "Convention" });
  await expect(panel).toContainText(fair.name);
  await expect(panel).toContainText(fair.booths[0]?.name ?? "");
  await expect(panel).toContainText(fair.merch[0]?.title ?? "");
  await expect(
    panel.getByRole("link", { name: "See it in Reiya" }),
  ).toHaveAttribute(
    "href",
    `http://localhost:${String(reiyaPort)}/events/${fair.slug}`,
  );
});

test("a sortie follows its convention when Reiya changes the days", async ({
  browser,
}) => {
  const fair = announce(20, 20);
  const { page } = await person(browser, "Sora");
  await page.goto(`/?convention=${fair.slug}`);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.name);
  await whenAlive(page);
  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
  const panel = page.getByRole("region", { name: "Convention" });
  await expect(panel).toContainText(fair.name);
  known.set(fair.slug, { ...fair, days: null });
  await page.reload();
  await expect(panel).toContainText("Dates to be announced");
});

test("a sortie to a convention made without a connection keeps it", async ({
  browser,
}) => {
  const fair = announce(20, 22);
  const { page } = await person(browser, "Nao");
  await page.goto(`/?convention=${fair.slug}`);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.name);
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Get the link" }).click();
  const waiting = page.getByText("Waiting to be sent");
  await expect(waiting).toBeVisible();

  await page.context().setOffline(false);
  await expect(waiting).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole("link", { name: fair.name }).click();
  await expect(page.getByRole("region", { name: "Convention" })).toContainText(
    fair.booths[0]?.name ?? "",
  );
});

test("a convention can be left out, and none is made up", async ({
  browser,
}) => {
  const fair = announce(5, 6);
  const past = announce(-6, -5);
  const { page } = await person(browser, "Yui");
  await page.goto(`/?convention=${fair.slug}`);
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue(fair.name);
  await whenAlive(page);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText(fair.name, { exact: true })).toHaveCount(0);
  await page.getByLabel("Title").fill("Mine");

  for (const [slug, words] of [
    [past.slug, "This convention is over."],
    ["nobody-knows", "Reiya does not know this convention."],
  ] as const) {
    await page.goto(`/?convention=${slug}`);
    await expect(page.getByText(words).first()).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Mine");
  }
});

test("someone signed out keeps the convention on the way to sign in", async ({
  page,
}) => {
  const fair = announce(5, 6);
  await page.goto(`/?convention=${fair.slug}`);
  await expect(
    page.getByRole("button", { name: "Continue with Shikanime Studio" }),
  ).toBeVisible();
  await expect(page).toHaveURL(`/?convention=${fair.slug}`);
});
