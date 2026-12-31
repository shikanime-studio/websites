import { expect } from "@playwright/test";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import { ownLegalPath } from "@shikanime-studio/design/legal";
import { test } from "../testings/without-google";

const CONTINUE = {
  en: "Continue with Google",
  fr: "Continuer avec Google",
  ja: "Google で続ける",
};

for (const language of ["en", "fr", "ja"] as const) {
  test(`signing in goes to Google in the same page: ${language}`, async ({
    baseURL,
    context,
    page,
  }) => {
    await context.addCookies([
      { name: languageCookieName, value: language, url: baseURL! },
    ]);
    await context.route("https://accounts.google.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }),
    );

    await page.goto("/login");
    for (const name of ["terms", "privacy"] as const) {
      await expect(
        page.locator(`main a[href="${ownLegalPath(name)}"]`),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: CONTINUE[language] }).click();

    await expect(page.getByRole("heading", { name: "Google" })).toBeVisible();
    const google = new URL(page.url());
    expect(google.origin).toBe("https://accounts.google.com");
    expect(google.searchParams.get("redirect_uri")).toBe(
      `${baseURL!}/api/auth/callback/google`,
    );
    expect(context.pages()).toHaveLength(1);
  });
}
