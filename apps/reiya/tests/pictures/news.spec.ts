import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { Option, Schema } from "effect";

/** Every picture of the news of Reiya, each taken from Reiya itself. */

const News = new URL("../../whats-new/", import.meta.url);

/** A page asking for the sorties of its reader, alone in its request. */
const readAsk = Schema.decodeUnknownOption(
  Schema.Struct({ id: Schema.Int, tag: Schema.Literal("getMySorties") }),
);
const askFor = (body: unknown) => Option.map(readAsk(body), ({ id }) => id);

test("a convention", async ({ page }) => {
  await page.goto("/explore");
  await page.locator('main a[href^="/events/"]').first().click();
  await expect(page.locator("dl").first().getByText("Where")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "convention");
});

/** Signing in takes Accounts, and the sorties are in Sorties: made up here. */
test("your sorties to a convention", async ({ page }) => {
  await page.route("**/api/auth/get-session*", (route) =>
    route.fulfill({
      json: {
        session: { id: "s", userId: "a" },
        user: { id: "a", name: "Aki", email: "aki@example.com", image: null },
      },
    }),
  );
  await page.route(/\/rpc\/?$/, async (route) => {
    const asked = askFor(route.request().postDataJSON());
    if (Option.isNone(asked)) return route.fallback();
    await route.fulfill({
      json: [
        {
          _tag: "Exit",
          requestId: asked.value,
          exit: {
            _tag: "Success",
            value: [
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
            ],
          },
        },
      ],
    });
  });
  await page.goto("/explore");
  await page.locator('main a[href^="/events/"]').first().click();
  const yours = page.getByRole("region", { name: "Your sorties there" });
  await expect(yours.getByRole("listitem")).toHaveCount(2);
  await yours.evaluate((part) => part.scrollIntoView({ block: "end" }));
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "your-sorties");
});
