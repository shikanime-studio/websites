import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { appsOf, callersOf } from "@shikanime-studio/sdk/caller";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Effect, Schema } from "effect";
import { changeDatabase } from "./local-database";

/** Apps that ask others in their own name, with nobody signed in. */

const Registered = Schema.fromJsonString(
  Schema.Struct({ secret: Schema.String }),
);
const Given = Schema.Struct({ access_token: Schema.String });

test("an app gets a token for Boites in its own name, if it was given that", async ({
  baseURL,
  request,
}) => {
  const site = siteOf("boites", undefined, true);
  const accountsSite = baseURL ?? "";
  const folder = mkdtempSync(join(tmpdir(), "own-name-"));

  /** Registers an app, and asks Accounts for a token as its server does. */
  const ask = async (id: string, ...options: string[]) => {
    const out = join(folder, `${id}.json`);
    await changeDatabase("node", [
      "scripts/register-client.mjs",
      ...["--id", id, "--local", "--out", out, ...options],
      ...["--redirect", `https://${id}.test/api/auth/callback/accounts`],
    ]);
    const { secret } = Schema.decodeUnknownSync(Registered)(
      readFileSync(out, "utf8"),
    );
    return request.post("/api/auth/oauth2/token", {
      form: {
        grant_type: "client_credentials",
        client_id: id,
        client_secret: secret,
        scope: ownScopes.boxes,
        resource: site,
      },
    });
  };

  try {
    const answer = await ask("own-name", "--own", "boxes");
    const { access_token: token } = Schema.decodeUnknownSync(Given)(
      await answer.json(),
    );
    const headers = new Headers({ authorization: `Bearer ${token}` });
    const asked = { accountsSite, site };
    const appOf = appsOf({ ...asked, access: "boxes" });
    expect(await Effect.runPromise(appOf(headers))).toBe("own-name");
    // It stands for no person.
    const personOf = callersOf({ ...asked, access: "files" });
    expect(await Effect.runPromise(personOf(headers))).toBeNull();

    expect((await ask("no-own-name")).status()).toBe(400);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
