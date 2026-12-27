import { languageCookie } from "@shikanime-studio/design/i18n/cookie";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { betterAuth } from "better-auth";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { refusalOf } from "./auth-words";
import { authWords } from "./auth/server";

const site = "https://app.example.test";
const auth = betterAuth({
  baseURL: site,
  secret: "only-for-this-test-and-long-enough",
  emailAndPassword: { enabled: true },
  logger: { disabled: true },
  plugins: [authWords()],
});
const Wrong = {
  en: "Invalid email or password",
  fr: "Email ou mot de passe invalide",
  ja: "メールアドレスまたはパスワードが無効です",
};

/** What someone is told whose password is wrong. */
async function refusal(headers: Record<string, string>) {
  const answer = await auth.handler(
    new Request(`${site}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ email: "a@example.test", password: "wrong-one" }),
    }),
  );
  expect(answer.ok).toBe(false);
  return refusalOf((await answer.json()) as { message?: string }, "own words");
}

const language = fc.constantFrom(...languages.map(({ code }) => code));
const { hostname, protocol } = new URL(site);

describe("authWords", () => {
  it("says it in the chosen language, whatever the browser asks for", async () => {
    await fc.assert(
      fc.asyncProperty(language, language, async (chosen, asked) => {
        const cookie = languageCookie(chosen, { hostname, protocol });
        const headers = {
          cookie: cookie.split(";")[0]!,
          "accept-language": asked,
          origin: site,
        };
        expect(await refusal(headers)).toBe(Wrong[chosen]);
      }),
      { numRuns: 9 },
    );
  });

  it("follows the browser until one is chosen, else it is in English", async () => {
    expect(await refusal({ "accept-language": "ja-JP,en;q=0.5" })).toBe(
      Wrong.ja,
    );
    expect(await refusal({ "accept-language": "de-DE" })).toBe(Wrong.en);
  });
});

describe("refusalOf", () => {
  it("leaves out what is only in English", async () => {
    await fc.assert(
      fc.property(fc.string(), (message) => {
        expect(refusalOf({ message }, "own words")).toBe("own words");
      }),
    );
  });
});
