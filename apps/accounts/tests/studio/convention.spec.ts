import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import { allowInWindow } from "../testings/allowing";
import { enterApp, person, pressUntil } from "../testings/people";

/** From a convention in Reiya to a sortie there, whose link friends get. */

const reiya = developmentSite("reiya");

test("a convention found in Reiya is where friends go, planned there", async ({
  browser,
}) => {
  const who = await person(browser, {
    viewport: { width: 390, height: 844 },
  });
  const { page } = who;
  await enterApp(who, "reiya");
  await page.goto(`${reiya}/explore?type=events`);
  const links = page.locator('main h3 a[href^="/events/"]');
  await links.first().waitFor();
  const addresses = await links.evaluateAll((all) =>
    all.map((link) => link.getAttribute("href") ?? ""),
  );
  const plan = page.getByRole("main").getByRole("button", {
    name: "Plan a sortie",
  });
  // What the seed made is another each time, and some of it is over.
  for (const address of addresses) {
    await page.goto(`${reiya}${address}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (await plan.isEnabled()) break;
  }
  const event = page.url();
  const name =
    (await page.getByRole("heading", { level: 1 }).textContent()) ?? "";
  const booths = await page
    .getByRole("region", { name: "Booths" })
    .getByRole("listitem")
    .evaluateAll((rows) => rows.map((row) => row.firstChild?.textContent));

  const link =
    await test.step("they plan it without leaving Reiya", async () => {
      const planning = page.getByRole("dialog", { name: "Plan a sortie" });
      await pressUntil(plan, () => expect(planning).toBeVisible());
      await allowInWindow(planning, "Sorties");
      await expect(planning.getByLabel("Title")).toHaveValue(name);
      await planning.getByRole("button", { name: "Plan the sortie" }).click();
      const address = await planning.locator("code").textContent();
      expect(address).toMatch(/\/s\/[0-9a-f]{24}$/);
      await planning.getByRole("button", { name: "Done" }).click();
      await expect(page).toHaveURL(event);
      return address ?? "";
    });

  await test.step("it shows on the convention, once they let Reiya see", async () => {
    const theirs = page.getByRole("region", { name: "Your sorties there" });
    await allowInWindow(theirs, "Sorties");
    await expect(theirs).toContainText("Only you see them here.");
    await expect(theirs.getByRole("link", { name })).toHaveAttribute(
      "href",
      link,
    );
    await expect(page).toHaveURL(event);
  });

  await test.step("a friend with the link sees it, and the way back", async () => {
    const friend = await (await ownBrowser(browser)).newPage();
    await friend.goto(link);
    const panel = friend.getByRole("region", { name: "What it's about" });
    await expect(panel).toContainText(name);
    if (booths[0]) await expect(panel).toContainText(booths[0]);
    const back = panel.getByRole("link", { name: "See it in Reiya" });
    await expect(back).toHaveAttribute("href", event);
    await friend.goto(event);
    await expect(friend.getByRole("heading", { level: 1 })).toHaveText(name);
  });
});
