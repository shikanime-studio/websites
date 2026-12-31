import { expect } from "@playwright/test";
import * as fc from "fast-check";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

const app = fc.record({
  client_name: fc.string({ minLength: 1, maxLength: 40 }),
  redirect_uris: fc.uniqueArray(
    fc.webUrl({ validSchemes: ["https"], withFragments: false }),
    { minLength: 1, maxLength: 3 },
  ),
});

test("someone who is signed in cannot add an app of their own", async ({
  page,
}) => {
  await signIn(page);
  const origin = new URL(page.url()).origin;
  await fc.assert(
    fc.asyncProperty(app, async (data) => {
      const answer = await page.request.post("/api/auth/oauth2/create-client", {
        data,
        headers: { origin },
      });
      expect(answer.status()).toBe(401);
    }),
    { numRuns: 20 },
  );
});

test("someone who is signed in cannot list or read apps to change them", async ({
  page,
}) => {
  await signIn(page);
  const paths = ["get-clients", "get-client?client_id=transfert"];
  for (const path of paths) {
    const answer = await page.request.get(`/api/auth/oauth2/${path}`);
    expect(answer.status(), path).toBe(401);
  }
});
