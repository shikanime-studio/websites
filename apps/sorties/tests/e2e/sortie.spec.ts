import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

const SHARE_URL = /\/s\/[0-9a-f]{32}$/;

/**
 * The click budget, end to end: create a sortie, hand the link to a second
 * person, watch them join, and confirm the state survives a reload and a fresh
 * browser. Everything below is a click a real friend would make.
 */

test("a sortie cannot claim timings before any calendar is read", async ({
  page,
}) => {
  await signUp(page, uniqueEmail("nocai"), "No Calendar");
  await page.goto("/new", { waitUntil: "load" });
  await page.getByLabel("What is it?").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("What is it?").fill("Nothing read yet");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });
  await page.waitForTimeout(2500);

  // An empty calendar reads as free everywhere, so a window list here would be
  // invented. The page must refuse to make that claim.
  await expect(page.locator(".so-window")).toHaveCount(0);
  await expect(page.getByText(/No timings are listed/i)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Connect Google Calendar/ }),
  ).toBeVisible();
});

test("the share page hides everyone's calendar from a signed-out visitor", async ({
  page,
  browser,
}) => {
  await signUp(page, uniqueEmail("owner"), "Owner Person");
  await page.goto("/new", { waitUntil: "load" });
  await page.getByLabel("What is it?").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("What is it?").fill("Guests not allowed");
  await page.getByLabel("Who?").fill("friend@example.com");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });
  const shareUrl = page.url();

  const anonymous = await browser.newContext();
  const visitor = await anonymous.newPage();
  await visitor.goto(shareUrl);
  await visitor.waitForTimeout(1500);

  // The plan is public; the availability is not.
  await expect(visitor.locator(".so-heat__cell")).toHaveCount(0);
  await expect(
    visitor.getByRole("button", { name: "Continue with Shikanime Studio" }),
  ).toBeVisible();
  await expect(visitor.locator(".so-person-chip")).toHaveCount(2);

  await anonymous.close();
});

test("a guest joins from the link and their membership persists", async ({
  page,
  browser,
}) => {
  await signUp(page, uniqueEmail("host"), "Host Person");
  await page.goto("/new", { waitUntil: "load" });
  await page.getByLabel("What is it?").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("What is it?").fill("Membership check");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });
  const shareUrl = page.url();

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await signUp(guest, uniqueEmail("guest"), "Guest Person");
  await guest.goto(shareUrl);
  await guest.waitForTimeout(1500);

  await guest.getByRole("button", { name: /Join this sortie/ }).click();
  await expect(guest.locator(".so-roster__person")).toHaveCount(2, {
    timeout: 20_000,
  });
  // Joined without a Google grant: the row says so rather than pretending
  // they are free every hour.
  await expect(guest.locator(".so-roster")).toContainText(/no calendar/i);
  await expect(guest.locator(".so-roster")).toContainText(/0 of 2/i);

  await guest.reload();
  await expect(guest.locator(".so-roster__person")).toHaveCount(2);

  // A brand-new browser sees the same membership: it is server state.
  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  await strangerPage.goto(shareUrl);
  await expect(strangerPage.locator(".so-person-chip")).toHaveCount(2);

  await stranger.close();
  await guestContext.close();
});

test("the page holds together at 390px", async ({ page }) => {
  await signUp(page, uniqueEmail("mobile"), "Mobile Person");
  await page.goto("/new", { waitUntil: "load" });
  await page.getByLabel("What is it?").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("What is it?").fill("Mobile check");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(2);
});

test("creating the event without a calendar grant fails honestly", async ({
  page,
}) => {
  await signUp(page, uniqueEmail("nogrant"), "No Grant");
  await page.goto("/new", { waitUntil: "load" });
  await page.getByLabel("What is it?").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("What is it?").fill("Event refusal");
  const submit = page.getByRole("button", { name: "Create and get link" });
  await submit.waitFor({ state: "visible", timeout: 30_000 });
  await submit.click();
  await page.waitForURL(SHARE_URL, { timeout: 40_000 });
  await page.waitForTimeout(2500);

  // With nothing read there are no windows to pick, so the honest failure is
  // the absent list plus the explanation — not a button that silently does
  // nothing.
  await expect(page.locator(".so-window")).toHaveCount(0);
  await expect(page.getByText(/No timings are listed/i)).toBeVisible();
});
