import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { FakePlanning } from "@shikanime-studio/foundation/testings/planning";
import { signInWithSorties } from "../testings/signed-in";

/** Every picture of the news of Reiya, each taken from Reiya itself. */

const News = new URL("../../whats-new/", import.meta.url);

test("a convention", async ({ page }) => {
  await page.goto("/explore");
  await page.locator('main a[href^="/events/"]').first().click();
  await expect(page.locator("dl").first().getByText("Where")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "convention");
});

/** Signing in takes Accounts, and the sorties are in Sorties: made up here. */
test("your sorties to a convention", async ({ page }) => {
  await signInWithSorties(page, [
    {
      title: "Saturday with the club",
      path: "/sorties/club",
      startsLocal: "2027-07-10T10:30",
      place: "In front of the main entrance",
      peopleCount: 6,
    },
    {
      title: "Hunting for prints",
      path: "/sorties/prints",
      startsLocal: "2027-07-11",
      place: null,
      peopleCount: 2,
    },
  ]);
  await page.goto("/explore");
  await page.locator('main a[href^="/events/"]').first().click();
  const yours = page.getByRole("region", { name: "Your sorties there" });
  await expect(yours.getByRole("listitem")).toHaveCount(2);
  await yours.evaluate((part) => part.scrollIntoView({ block: "end" }));
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "your-sorties");
});

test("planning a sortie to a convention", async ({ page, context }) => {
  await signInWithSorties(page, []);
  await new FakePlanning().serve(context);
  await page.goto("/explore");
  const events = page.locator('main a[href^="/events/"]');
  await events.first().waitFor();
  const plan = page.getByRole("main").getByRole("button", {
    name: "Plan a sortie",
  });
  // What the seed made is another each time, and some of it is over.
  for (const address of await events.evaluateAll((all) =>
    all.map((link) => link.getAttribute("href") ?? ""),
  )) {
    await page.goto(address);
    await page.waitForLoadState("networkidle");
    if (await plan.isEnabled()) break;
  }
  await plan.click();
  await expect(page.getByLabel("Title")).toBeVisible();
  await shoot(News, page, "plan-sortie");
});
