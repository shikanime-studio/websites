import { expect, test } from "@playwright/test";

/**
 * Against a build, as the limits look at how the app was made: once, one of
 * them was off for everyone but in the tests.
 */

/** An address of its own for each run, as Cloudflare would give it. */
const someAddress = () =>
  `2001:db8:${crypto.randomUUID().slice(0, 4)}:${crypto.randomUUID().slice(0, 4)}::1`;

test("nobody can try to sign in again and again", async ({
  request,
  baseURL,
}) => {
  const attempt = {
    headers: { "cf-connecting-ip": someAddress(), origin: baseURL ?? "" },
    data: { provider: "nobody" },
  };
  for (let count = 0; count < 3; count++) {
    const answer = await request.post("/api/auth/sign-in/social", attempt);
    expect(answer.status()).not.toBe(429);
  }
  const held = await request.post("/api/auth/sign-in/social", attempt);
  expect(held.status()).toBe(429);
  expect(Number(held.headers()["retry-after"])).toBeGreaterThan(0);
});

test("who asks an API without end is held up, and still opens pages", async ({
  request,
}) => {
  const headers = { "cf-connecting-ip": someAddress() };
  const ask = () => request.post("/rpc", { headers, data: [] });
  const answers = await Promise.all(Array.from({ length: 320 }, ask));
  const held = answers.filter((answer) => answer.status() === 429);
  expect(held.length).toBeGreaterThan(0);
  expect(held.length).toBeLessThan(answers.length);
  expect(held[0]?.headers()["retry-after"]).toBe("60");

  const page = await request.get("/", { headers });
  expect(page.ok()).toBe(true);
});
