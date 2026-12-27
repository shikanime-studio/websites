import { expect, test } from "@playwright/test";

const TITLES = {
  en: "Find merch and artists⁠—without the algorithm.",
  fr: "Trouvez du merch et des artistes, sans algorithme.",
  ja: "アルゴリズムに頼らず、グッズとアーティストに出会おう。",
};

test("the first page is in the language the browser asks for", async ({
  browser,
}) => {
  for (const [locale, lang] of [
    ["fr-CA", "fr"],
    ["ja-JP", "ja"],
    ["de-DE", "en"],
  ] as const) {
    // Without scripts, only what the server wrote is on the page.
    const context = await browser.newContext({
      locale,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(
      page.getByRole("heading", { level: 1, name: TITLES[lang] }),
    ).toBeVisible();
    await context.close();
  }
});

test("a language that was chosen stays on the next pages", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat|missing key/i.test(message.text())) errors.push(message.text());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: TITLES.fr }),
  ).toBeVisible();

  await page.goto("/following?tab=artists", { waitUntil: "networkidle" });
  await expect(page.getByRole("tab", { name: "Artistes" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "Langue" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a sign-in that can't start says so, in the chosen language", async ({
  page,
}) => {
  // What a server says in the reader's language is passed on as it is.
  const told = "Trop de tentatives";
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({
      status: 429,
      json: { code: "SLOW_DOWN", message: told, originalMessage: "Too many" },
    }));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "Français" }).click();
  const signIn = page
    .getByRole("banner")
    .getByRole("button", { name: "Se connecter" });
  await signIn.click();
  const notices = page.getByRole("region", { name: "Notifications" });
  await expect(notices.getByText(told)).toBeVisible();

  // What it says in English gives way to the app's own words.
  await page.unroute("**/api/auth/sign-in/social");
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ status: 500, json: { message: "Out of order" } }));
  await signIn.click();
  await expect(notices.getByText("L'espace compte est injoignable")).toBeVisible();
  await expect(page.getByText("Out of order")).toHaveCount(0);
});
