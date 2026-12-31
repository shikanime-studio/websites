import { expect } from "@playwright/test";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import { test } from "../testings/without-google";

const CALLED_OFF = {
  en: "Sign-in called off",
  fr: "Connexion annulée",
  ja: "ログインを中止しました",
};

const WRONG = {
  en: "Invalid email or password",
  fr: "Email ou mot de passe invalide",
  ja: "メールアドレスまたはパスワードが無効です",
};

for (const language of ["en", "fr", "ja"] as const) {
  test(`a failed sign-in is told in the chosen language: ${language}`, async ({
    baseURL,
    context,
    page,
  }) => {
    await context.addCookies([
      { name: languageCookieName, value: language, url: baseURL! },
    ]);

    const refused = await context.request.post("/api/auth/sign-in/email", {
      headers: { origin: baseURL! },
      data: { email: "nobody@example.test", password: "not-the-password" },
    });
    expect(refused.ok()).toBe(false);
    expect(await refused.json()).toMatchObject({ message: WRONG[language] });

    // Google sends someone back here who chose no account.
    await page.goto("/api/auth/callback/google?error=access_denied&state=none");
    await expect(page).toHaveURL(/\/sign-in-failed\?/);
    await page.goto("/sign-in-failed?error=access_denied");
    await expect(
      page.getByRole("heading", { level: 1, name: CALLED_OFF[language] }),
    ).toBeVisible();
  });
}

test("the page of a failed sign-in repeats a code, and nothing else", async ({
  page,
}) => {
  await page.goto("/sign-in-failed?error=state_mismatch");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign-in failed" }),
  ).toBeVisible();
  await expect(page.getByText("Error code: state_mismatch")).toBeVisible();

  await page.goto("/sign-in-failed?error=Call%20this%20number");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign-in failed" }),
  ).toBeVisible();
  await expect(page.getByText("Call this number")).toHaveCount(0);
});
