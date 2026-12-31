import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { Schema } from "effect";
import { registerClient, registerPublicClient } from "../testings/scripts";
import { signIn } from "../testings/sign-in";
import { test } from "../testings/without-google";

/** A program on someone's computer signs them in, and has no secret. */

const Given = Schema.Struct({
  id_token: Schema.String,
  refresh_token: Schema.String,
});
const Listening = Schema.Struct({ port: Schema.Number });

/** The program, which listens on the computer for who comes back. */
async function listening() {
  const server = createServer((_, answer) => answer.end("Back"));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = Schema.decodeUnknownSync(Listening)(server.address());
  return { server, back: `http://127.0.0.1:${port}/callback` };
}
const random = () => randomBytes(32).toString("base64url");

test("a program without a secret signs someone in, if it proves that it asked", async ({
  page,
  request,
}) => {
  const id = `program-${crypto.randomUUID()}`;
  const { server, back } = await listening();
  await registerPublicClient(id, back);
  await signIn(page);

  const proof = random();
  /** Goes through the sign-in, and comes back with a code. */
  const codeFor = async () => {
    const asked = new URLSearchParams({
      response_type: "code",
      client_id: id,
      redirect_uri: back,
      scope: "openid offline_access",
      state: random(),
      code_challenge: createHash("sha256").update(proof).digest("base64url"),
      code_challenge_method: "S256",
    });
    await page.goto(`/api/auth/oauth2/authorize?${asked}`);
    const allow = page.getByRole("button", { name: "Allow" });
    await expect(
      allow.or(page.getByText("Back", { exact: true })),
    ).toBeVisible();
    if (await allow.isVisible()) await allow.click();
    await page.waitForURL(`${back}?*`);
    return new URL(page.url()).searchParams.get("code") ?? "";
  };
  const ask = (form: Record<string, string>) =>
    request.post("/api/auth/oauth2/token", {
      form: { client_id: id, ...form },
    });
  const trade = (code: string, verifier: string) =>
    ask({
      grant_type: "authorization_code",
      redirect_uri: back,
      code,
      code_verifier: verifier,
    });

  const answer = await trade(await codeFor(), proof);
  const given = Schema.decodeUnknownSync(Given)(await answer.json());
  const renewed = await ask({
    grant_type: "refresh_token",
    refresh_token: given.refresh_token,
  });
  Schema.decodeUnknownSync(Given)(await renewed.json());

  expect((await trade(await codeFor(), random())).ok()).toBe(false);
  expect((await ask({ grant_type: "client_credentials" })).ok()).toBe(false);
  server.close();
});

test("an app that has a secret can't lose it by mistake", async () => {
  const id = `app-${crypto.randomUUID()}`;
  const back = "http://127.0.0.1:48211/callback";
  const folder = mkdtempSync(join(tmpdir(), "public-app-"));
  try {
    await registerClient(id, join(folder, "app.json"), ["--redirect", back]);
    await expect(registerPublicClient(id, back)).rejects.toThrow();
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("a program can't be registered with something that is no address", async () => {
  const id = `program-${crypto.randomUUID()}`;
  await expect(registerPublicClient(id, "not-a-url")).rejects.toThrow();
});
