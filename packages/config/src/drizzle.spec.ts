import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { studioDatabase } from "./drizzle";

let root = "";

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-database-"));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true });
});

const word = fc.stringMatching(/^[a-z0-9]{1,12}$/);
const credentials = fc.record({
  CLOUDFLARE_ACCOUNT_ID: word,
  CLOUDFLARE_API_TOKEN: word,
  CLOUDFLARE_DATABASE_ID: word,
});

describe("the database Drizzle works on", () => {
  it("is never the one people use, unless REMOTE=true", async () => {
    await fc.assert(
      fc.property(
        credentials,
        fc.option(fc.string().filter((text) => text !== "true")),
        (secrets, remote) => {
          const env =
            remote === null ? secrets : { ...secrets, REMOTE: remote };
          expect(studioDatabase(env, root)).not.toHaveProperty("driver");
        },
      ),
    );
  });

  it("is the one the credentials name with REMOTE=true", async () => {
    await fc.assert(
      fc.property(credentials, (secrets) => {
        expect(
          studioDatabase({ ...secrets, REMOTE: "true" }, root),
        ).toMatchObject({
          driver: "d1-http",
          dbCredentials: {
            accountId: secrets.CLOUDFLARE_ACCOUNT_ID,
            databaseId: secrets.CLOUDFLARE_DATABASE_ID,
            token: secrets.CLOUDFLARE_API_TOKEN,
          },
        });
      }),
    );
  });

  it("is refused with REMOTE=true and a credential missing", async () => {
    await fc.assert(
      fc.property(
        credentials,
        fc.constantFrom(
          "CLOUDFLARE_ACCOUNT_ID" as const,
          "CLOUDFLARE_API_TOKEN" as const,
          "CLOUDFLARE_DATABASE_ID" as const,
        ),
        (secrets, missing) => {
          const env = { ...secrets, REMOTE: "true", [missing]: undefined };
          expect(() => studioDatabase(env, root)).toThrow(missing);
        },
      ),
    );
  });

  it("is the file of the development server, once there is one", () => {
    const directory = path.join(
      root,
      ".wrangler/state/v3/d1/miniflare-D1DatabaseObject",
    );
    fs.mkdirSync(directory, { recursive: true });
    expect(studioDatabase({}, root)).not.toHaveProperty("dbCredentials");
    fs.writeFileSync(path.join(directory, "data.sqlite"), "");
    expect(studioDatabase({}, root)).toHaveProperty("dbCredentials", {
      url: path.join(directory, "data.sqlite"),
    });
  });
});
