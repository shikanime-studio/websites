import type { Browser, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { webcrypto } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout } from "node:timers/promises";
import { expect } from "@playwright/test";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";

const site = developmentSite("accounts");
const issuer = `${site}/api/auth`;
const signing = { name: "ECDSA", hash: "SHA-256" };

const encoded = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/**
 * Accounts, as far as Fade talks to it, on the port where it would be. It lets
 * this person in without a question.
 */
export async function answerForAccounts(person: { readonly sub: string }) {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    ...([true, ["sign", "verify"]] as const),
  );
  const key = await webcrypto.subtle.exportKey("jwk", publicKey);
  let nonce: string | null = null;

  /** Says who it is in a way that only Accounts can. */
  const idToken = async () => {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      ...{ ...person, iss: issuer, aud: "fade", iat: now, exp: now + 600 },
      ...(nonce !== null && { nonce }),
    };
    const body = `${encoded({ alg: "ES256", kid: "1" })}.${encoded(claims)}`;
    const signature = await webcrypto.subtle.sign(
      ...([signing, privateKey, Buffer.from(body)] as const),
    );
    return `${body}.${Buffer.from(signature).toString("base64url")}`;
  };

  const answers: Record<string, () => unknown> = {
    "/api/auth/.well-known/openid-configuration": () => ({
      issuer,
      authorization_endpoint: `${issuer}/oauth2/authorize`,
      token_endpoint: `${issuer}/oauth2/token`,
      userinfo_endpoint: `${issuer}/oauth2/userinfo`,
      jwks_uri: `${issuer}/jwks`,
      id_token_signing_alg_values_supported: ["ES256"],
    }),
    "/api/auth/jwks": () => ({
      keys: [{ ...key, kid: "1", alg: "ES256", use: "sig" }],
    }),
    "/api/auth/oauth2/token": async () => ({
      access_token: "token",
      token_type: "Bearer",
      id_token: await idToken(),
    }),
    "/api/auth/oauth2/userinfo": () => person,
  };

  const server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(request.url ?? "/", site);
    if (pathname === "/api/auth/oauth2/authorize") {
      // It asks them there, and sends them back with a code.
      nonce = searchParams.get("nonce");
      const back = new URL(searchParams.get("redirect_uri") ?? "");
      back.searchParams.set("code", "code");
      back.searchParams.set("state", searchParams.get("state") ?? "");
      response.writeHead(302, { location: back.toString() }).end();
      return;
    }
    void Promise.resolve(answers[pathname]?.()).then((answer) =>
      response
        .writeHead(answer ? 200 : 404, { "content-type": "application/json" })
        .end(JSON.stringify(answer ?? null)),
    );
  });
  // Another test may be Accounts right now, and there is one such port.
  for (;;) {
    server.listen(developmentPorts.accounts);
    try {
      await once(server, "listening");
      return server;
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("EADDRINUSE"))) {
        throw error;
      }
      await setTimeout(250);
    }
  }
}

/** The page of shared projects, for who just signed in there. */
export async function enterShared(
  browser: Browser,
  person: { readonly sub: string; readonly name: string },
  viewport: { readonly width: number; readonly height: number },
): Promise<Page> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const accounts = await answerForAccounts(person);
  try {
    await page.goto("/shared");
    await page
      .getByRole("main")
      .getByRole("button", { name: "Sign in" })
      .click();
    await expect(page.getByLabel("Name of the project")).toBeVisible();
  } finally {
    accounts.closeAllConnections();
    accounts.close();
  }
  return page;
}
