import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import { answer, enterApp, person, pressUntil } from "../testings/people";

/** From a convention in Reiya to going there with friends in Sorties. */

const reiya = developmentSite("reiya");
const sorties = developmentSite("sorties");

test("a convention found in Reiya is where friends go with Sorties", async ({
  browser,
}) => {
  const who = await person(browser, {
    viewport: { width: 390, height: 844 },
  });
  const { page } = who;
  await page.goto(`${reiya}/explore`);
  const links = page.locator('main a[href^="/events/"]');
  await links.first().waitFor();
  const addresses = await links.evaluateAll((all) =>
    all.map((link) => link.getAttribute("href") ?? ""),
  );
  const plan = page.getByRole("main").getByRole("link", {
    name: "Plan a sortie",
  });
  // What the seed made is another each time, and some of it is over.
  for (const address of addresses) {
    await page.goto(`${reiya}${address}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (await plan.isVisible()) break;
  }
  const event = page.url();
  const name =
    (await page.getByRole("heading", { level: 1 }).textContent()) ?? "";
  const booths = await page
    .getByRole("region", { name: "Booths" })
    .getByRole("listitem")
    .evaluateAll((rows) => rows.map((row) => row.firstChild?.textContent));

  await test.step("they sign in to Sorties on the way", async () => {
    await plan.click();
    await page.waitForURL(`${sorties}/**`);
    await pressUntil(
      page.getByRole("button", { name: "Continue with Shikanime Studio" }),
      () => page.waitForURL(/\/consent\?/, { timeout: 15_000 }),
    );
    await answer(page, "Allow");
    await page.waitForURL(`${sorties}/**`);
  });

  await test.step("the convention is still in the form", async () => {
    await expect(page.getByLabel("Title")).toHaveValue(name);
    await pressUntil(page.getByRole("button", { name: "Get the link" }), () =>
      page.waitForURL(/\/s\/[0-9a-f]{24}$/, { timeout: 15_000 }),
    );
  });

  await test.step("it shows on the convention, once they let Reiya see", async () => {
    const theirs = page.getByRole("region", { name: "Your sorties there" });
    const link = page.url();
    await page.goto(event);
    // Nobody's sorties show to someone who is not signed in.
    await expect(theirs).toHaveCount(0);
    await enterApp(who, "reiya");
    await page.goto(event);
    await pressUntil(
      theirs.getByRole("button", { name: "Show my sorties" }),
      () => page.waitForURL(/\/consent\?/, { timeout: 15_000 }),
    );
    await answer(page, "Allow");
    await page.waitForURL(event);
    await expect(theirs).toContainText("Only you see them here.");
    const sortie = theirs.getByRole("link", { name });
    await expect(sortie).toContainText("Opens Sorties");
    await sortie.click();
    await page.waitForURL(`${sorties}/s/**`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await page.goto(link);
  });

  await test.step("a friend with the link sees it, and the way back", async () => {
    const friend = await (await ownBrowser(browser)).newPage();
    await friend.goto(page.url());
    const panel = friend.getByRole("region", { name: "What it's about" });
    await expect(panel).toContainText(name);
    if (booths[0]) await expect(panel).toContainText(booths[0]);
    const back = panel.getByRole("link", { name: "See it in Reiya" });
    await expect(back).toHaveAttribute("href", event);
    await friend.goto(event);
    await expect(friend.getByRole("heading", { level: 1 })).toHaveText(name);
  });
});
