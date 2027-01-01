import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { FakePlanning } from "@shikanime-studio/foundation/testings/planning";
import { signInWithSorties } from "../testings/signed-in";

/** Every picture of the news of Reiya, each taken from Reiya itself. */

const News = new URL("../../whats-new/", import.meta.url);

test("a convention", async ({ page }) => {
  await page.goto("/explore?type=events");
  await page.locator('main h3 a[href^="/events/"]').first().click();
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
  await page.goto("/explore?type=events");
  await page.locator('main h3 a[href^="/events/"]').first().click();
  const yours = page.getByRole("region", { name: "Your sorties there" });
  await expect(yours.getByRole("listitem")).toHaveCount(2);
  await yours.evaluate((part) => part.scrollIntoView({ block: "end" }));
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "your-sorties");
});

test("planning a sortie to a convention", async ({ page, context }) => {
  await signInWithSorties(page, []);
  await new FakePlanning().serve(context);
  await page.goto("/explore?type=events");
  const events = page.locator('main h3 a[href^="/events/"]');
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

const Colors = ["#ff4d00", "#1a1a1a", "#d9b44a", "#3e6b64", "#8a3b2a"] as const;

/** A drawing in place of the pictures of the seed, which are of anything. */
const drawing = (index: number) => {
  const at = (step: number) => Colors[(index + step) % Colors.length];
  // Without a size of its own, it fills the place of the picture.
  return `<svg xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="${at(0)}"/>
    <circle cx="50%" cy="50%" r="28%" fill="${at(2)}"/></svg>`;
};

test("finding merch", async ({ page }) => {
  let drawn = 0;
  await page.route(/picsum\.photos|placehold\.co/, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: drawing((drawn += 1)),
    }),
  );
  await page.goto("/explore");
  await expect(page.getByRole("group", { name: "Category" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "merch");
});
