import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  assistantAddress,
  assistantScopes,
} from "@shikanime-studio/sdk/assistants";
import { Schema } from "effect";
import { picture, startProject, withoutFolders } from "../testings/fade";
import { answer, enterApp, person } from "../testings/people";

/**
 * An assistant that runs elsewhere, such as Claude on the web, uses the app
 * that someone has open. Nothing stands in for Accounts or for Fade.
 */

const accounts = developmentSite("accounts");
const fade = developmentSite("fade");
const address = assistantAddress(fade);
const Back = "http://127.0.0.1:45678/callback";

const Described = Schema.Struct({
  authorization_servers: Schema.NonEmptyArray(Schema.String),
});
const Issuer = Schema.Struct({
  authorization_endpoint: Schema.String,
  token_endpoint: Schema.String,
});
const Tokens = Schema.Struct({ access_token: Schema.String });
const Answer = Schema.Struct({
  result: Schema.Struct({
    isError: Schema.optionalKey(Schema.Boolean),
    content: Schema.Array(
      Schema.Struct({
        type: Schema.String,
        text: Schema.optionalKey(Schema.String),
        data: Schema.optionalKey(Schema.String),
        mimeType: Schema.optionalKey(Schema.String),
      }),
    ),
  }),
});

const headers = (token: string) => ({
  accept: "application/json, text/event-stream",
  ...(token && { authorization: `Bearer ${token}` }),
});

const call = (
  request: APIRequestContext,
  token: string,
  name: string,
  input = {},
) =>
  request.post(address, {
    headers: headers(token),
    data: {
      ...{ jsonrpc: "2.0", id: 1, method: "tools/call" },
      params: { name, arguments: input },
    },
  });

const resultOf = async (answer: Awaited<ReturnType<typeof call>>) =>
  Schema.decodeUnknownSync(Answer)(await answer.json()).result;

/** Finds from a refusal alone where to sign in, as an assistant does. */
async function issuerFor(request: APIRequestContext) {
  const refused = await call(request, "", "fade_list_photos");
  expect(refused.status()).toBe(401);
  const told = refused.headers()["www-authenticate"] ?? "";
  const [, description = ""] = /resource_metadata="([^"]+)"/.exec(told) ?? [];
  const { authorization_servers } = Schema.decodeUnknownSync(Described)(
    await (await request.get(description)).json(),
  );
  const { origin, pathname } = new URL(authorization_servers[0]);
  const issuer = await request.get(
    `${origin}/.well-known/oauth-authorization-server${pathname}`,
  );
  return Schema.decodeUnknownSync(Issuer)(await issuer.json());
}

/** Lets the assistant in to Fade, and gives the token that it gets. */
async function letIn(context: BrowserContext): Promise<string> {
  const { request } = context;
  const { authorization_endpoint, token_endpoint } = await issuerFor(request);
  const verifier = randomBytes(32).toString("base64url");
  const asked = new URLSearchParams({
    client_id: "test-assistant",
    redirect_uri: Back,
    response_type: "code",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "anything",
    scope: assistantScopes.fade,
    resource: address,
  });
  const page = await context.newPage();
  await page.route(`${Back}**`, (route) => route.fulfill({ body: "Done" }));
  await page.goto(`${authorization_endpoint}?${asked}`);
  await expect(page.getByText("Use Fade as you")).toBeVisible();
  await answer(page, "Allow");
  await page.waitForURL(`${Back}**`);
  const code = new URL(page.url()).searchParams.get("code") ?? "";
  await page.close();
  const given = await request.post(token_endpoint, {
    headers: { origin: accounts },
    form: {
      grant_type: "authorization_code",
      client_id: "test-assistant",
      redirect_uri: Back,
      code_verifier: verifier,
      code,
      resource: address,
    },
  });
  return Schema.decodeUnknownSync(Tokens)(await given.json()).access_token;
}

/** Takes the address along, which lets assistants ask from then on. */
async function copyAddress(page: Page) {
  await page.goto(`${fade}/settings?section=assistant`);
  await expect(page.getByText(address, { exact: true })).toBeVisible();
  const reach = page.getByRole("switch", {
    name: "Let assistants reach this app",
  });
  await expect(async () => {
    await page.getByRole("button", { name: /^(?:Copy|Copied)/ }).click();
    await expect(reach).toBeChecked({ timeout: 2000 });
  }).toPass({ timeout: 60_000 });
}

test("an assistant elsewhere sees the photo that is open in Fade", async ({
  browser,
}) => {
  const who = await person(browser);
  const { page } = who;
  const context = page.context();
  await withoutFolders(page);
  await enterApp(who, "fade");
  const token = await test.step("they let it in", () => letIn(context));

  await test.step("it hears that Fade can't be reached yet", async () => {
    const result = await resultOf(
      await call(context.request, token, "fade_list_photos"),
    );
    expect(result.isError).toBe(true);
  });

  await test.step("they turn it on, and open a photo", async () => {
    await copyAddress(page);
    await startProject(page, "Moonrise");
  });

  await test.step("it gets a preview as a picture", async () => {
    await expect(async () => {
      const { content } = await resultOf(
        await call(context.request, token, "fade_view_photo", {
          photo: picture,
        }),
      );
      expect(content).toContainEqual(
        expect.objectContaining({
          type: "image",
          mimeType: expect.stringMatching(/^image\//),
        }),
      );
    }).toPass({ timeout: 60_000 });
  });

  await test.step("nobody else gets anything with it", async () => {
    const other = await call(context.request, `${token}x`, "fade_view_photo");
    expect(other.status()).toBe(401);
  });
});
