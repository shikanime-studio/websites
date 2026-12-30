import { expect, test } from "@playwright/test";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";

/** The header shows the logo of the app's tab, and the menu that of each app. */
export function testOwnLogo(address: string) {
  test("the header has the logo of the app, and the menu that of each", async ({
    page,
  }) => {
    await page.goto(address);
    const tab = await page.request.get("/icon.svg");
    expect(tab.ok()).toBe(true);
    const drawn = page
      .getByRole("banner")
      .getByRole("link")
      .first()
      .locator("path");
    await expect(drawn).toHaveCount(1);
    const mark = (await drawn.getAttribute("d"))!;
    expect(await tab.text()).toContain(`d="${mark}"`);

    const places = [studioSite, ...studioApps];
    const menu = page.locator("#studio-apps");
    await expect(async () => {
      await page.locator("[popovertarget=studio-apps]").click();
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();
    const logos = menu.getByRole("link").locator("svg");
    await expect(logos).toHaveCount(places.length);
    const shapes = await logos.evaluateAll((all) =>
      all.map((logo) => logo.innerHTML),
    );
    expect(new Set(shapes).size).toBe(places.length);
  });
}
