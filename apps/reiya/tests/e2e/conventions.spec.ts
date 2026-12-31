import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  readSubject,
  SubjectRpcs,
  subjectsPath,
} from "@shikanime-studio/sdk/subjects";
import { Effect } from "effect";
import * as fc from "fast-check";
import { signInWithSorties } from "../testings/signed-in";

test.use({ viewport: { width: 390, height: 844 } });

/** Where the list of conventions leads, whatever the seed put in it. */
async function listed(page: Page) {
  await page.goto("/explore");
  const links = page.locator('main a[href^="/events/"]');
  await links.first().waitFor();
  return links.evaluateAll((found) =>
    found.map((link) => ({
      address: link.getAttribute("href") ?? "",
      name: link.querySelector("h4")?.textContent ?? "",
    })),
  );
}

test("every listed convention has a page that says when and where", async ({
  page,
}) => {
  const conventions = await listed(page);
  expect(conventions.length).toBeGreaterThan(0);
  for (const { address, name } of conventions) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    const facts = page.locator("dl").first();
    await expect(facts.getByText("When")).toBeVisible();
    await expect(facts.getByText("Where")).toBeVisible();
    await expect(facts).toContainText(/\d{4}/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});

test("a convention opens from the list, and the way back leads there", async ({
  page,
}) => {
  const conventions = await listed(page);
  await page.waitForLoadState("networkidle");
  const { address, name } = conventions.at(-1)!;
  const link = page.locator(`main a[href="${address}"]`);
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page).toHaveURL(address);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await page.goBack();
  await expect(page).toHaveURL("/explore");
});

test("a convention opens its own page from what one follows and from a search", async ({
  page,
}) => {
  const conventions = await listed(page);
  const { address, name } = await generated(
    "The convention",
    fc.constantFrom(...conventions),
  );
  for (const from of [
    "/following?tab=events",
    `/explore?q=${encodeURIComponent(name)}`,
  ]) {
    await page.goto(from);
    await page.waitForLoadState("networkidle");
    const links = page.locator(`main a[href="${address}"]`);
    // Its picture leads there as well as its name.
    await expect(links).toHaveCount(2);
    for (const link of [links.first(), links.last()]) {
      await link.click();
      await expect(page).toHaveURL(address);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.goBack();
      await expect(links).toHaveCount(2);
    }
  }
});

test("the window of a convention, sent before it had a page, stays closed", async ({
  page,
}) => {
  for (const { address } of await listed(page)) {
    await page.goto(
      `/following?tab=events&open=${encodeURIComponent(address)}`,
    );
    await page.waitForLoadState("networkidle");
    await expect(page.locator(`main a[href="${address}"]`)).toHaveCount(2);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("the merch of a convention is made by its booths", async ({ page }) => {
  for (const { address } of await listed(page)) {
    await page.goto(address);
    const booths = page.getByRole("region", { name: "Booths" });
    const merch = page.getByRole("region", { name: "Merch there" });
    const counts = await booths
      .getByRole("listitem")
      .evaluateAll((rows) =>
        rows.map((row) =>
          Number.parseInt(row.lastChild?.textContent ?? "", 10),
        ),
      );
    const items = counts.reduce((sum, count) => sum + (count || 0), 0);
    await expect(
      merch.getByRole("heading", { level: 3 }).getByRole("link"),
    ).toHaveCount(items);
  }
});

test("a piece of merch opens over its convention, and closes back to it", async ({
  page,
}) => {
  let opened = 0;
  for (const { address, name } of await listed(page)) {
    await page.goto(address);
    await page.waitForLoadState("networkidle");
    const pieces = page
      .getByRole("region", { name: "Merch there" })
      .getByRole("heading", { level: 3 })
      .getByRole("link");
    if ((await pieces.count()) === 0) continue;
    const title = (await pieces.last().textContent()) ?? "";
    await pieces.last().click();
    const window = page.getByRole("dialog", { name: title });
    await expect(window).toBeVisible();
    await window.getByRole("button", { name: "Close" }).click();
    await expect(window).toHaveCount(0);
    await expect(page).toHaveURL(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    opened += 1;
  }
  expect(opened).toBeGreaterThan(0);
});

test("a sortie is planned from a convention, unless it is over", async ({
  page,
}) => {
  for (const { address } of await listed(page)) {
    await page.goto(address);
    const slug = address.split("/").at(-1) ?? "";
    const isOver = await page.getByText("This convention is over.").isVisible();
    const plan = page
      .locator("main")
      .getByRole(isOver ? "button" : "link", { name: "Plan a sortie" });
    await expect(plan).toBeVisible();
    if (isOver) await expect(plan).toBeDisabled();
    else {
      const leads = new URL((await plan.getAttribute("href")) ?? "");
      expect(leads.searchParams.get("about")).toBe(`reiya:${slug}`);
      expect(leads.pathname).toBe("/");
    }
  }
});

test("a convention nobody knows is not found", async ({ page }) => {
  const known = new Set((await listed(page)).map(({ address }) => address));
  for (const address of [
    "/events/1",
    "/events/Not%20A%20Name",
    "/events/none",
  ]) {
    expect(known.has(address)).toBe(false);
    await page.goto(address);
    await expect(page.getByText(/not found/i).first()).toBeVisible();
  }
});

test("Sorties is sent to the card of the convention that was open", async ({
  page,
  baseURL,
}) => {
  const conventions = await listed(page);
  const { address, name } = await generated(
    "The convention",
    fc.constantFrom(...conventions),
  );
  await page.goto(address);
  const plan = page.getByRole("main").getByRole("link", {
    name: "Plan a sortie",
  });
  // One that is over has a button that does nothing.
  const about = (await plan.count())
    ? new URL((await plan.getAttribute("href")) ?? "").searchParams.get("about")
    : `reiya:${address.split("/").at(-1) ?? ""}`;
  const subject = readSubject(about);
  expect(subject).not.toBeNull();
  for (const [language, kind] of [
    ["en", "Convention"],
    ["ja-JP", "イベント"],
  ] as const) {
    const card = await Effect.runPromise(
      askApp(
        SubjectRpcs,
        {
          url: `${baseURL ?? ""}${subjectsPath}`,
          within: "10 seconds",
        },
        (reiya) => reiya.card({ key: subject?.key ?? "", language }),
      ),
    );
    expect(card).toMatchObject({ kind, title: name, path: address });
  }
});

test("a convention that is not there has no card", async ({ baseURL }) => {
  const key = await generated("A key", fc.uuid());
  const card = await Effect.runPromise(
    askApp(
      SubjectRpcs,
      {
        url: `${baseURL ?? ""}${subjectsPath}`,
        within: "10 seconds",
      },
      (reiya) => reiya.card({ key, language: "en" }),
    ),
  );
  expect(card).toBeNull();
});

const line = fc.record({
  title: fc.stringMatching(/^[a-z]{1,40}$/),
  path: fc.stringMatching(/^\/sorties\/[a-z0-9]{8}$/),
  startsLocal: fc.constantFrom("2027-07-10T10:30", "2027-07-11", null),
  place: fc.option(fc.stringMatching(/^[a-z]{1,40}$/)),
  peopleCount: fc.integer({ min: 1, max: 40 }),
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`someone's own sorties leave the convention where it is: ${String(viewport.width)}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const conventions = await listed(page);
    const sorties = await generated(
      "The sorties",
      fc.uniqueArray(line, { maxLength: 10, selector: ({ path }) => path }),
    );
    const { address } = await generated(
      "The convention",
      fc.constantFrom(...conventions),
    );
    let letGo = () => {};
    await signInWithSorties(
      page,
      sorties,
      new Promise((resolve) => {
        letGo = resolve;
      }),
    );
    await page.goto(address);
    const parts = [
      page.locator("dl").first(),
      // Not a link any more once the convention is over.
      page.locator("main").getByText("Plan a sortie", { exact: true }),
      page.getByRole("region", { name: "Booths", exact: true }),
    ];
    const places = () => Promise.all(parts.map((part) => part.boundingBox()));
    await page.evaluate(() => document.fonts.ready);
    const before = await places();
    expect(before).not.toContain(null);

    letGo();
    const yours = page.getByRole("region", { name: "Your sorties there" });
    await expect(yours.getByText("Only you see them here.")).toBeVisible();
    await expect(yours.getByRole("listitem")).toHaveCount(sorties.length);
    expect(await places()).toEqual(before);
  });
}
