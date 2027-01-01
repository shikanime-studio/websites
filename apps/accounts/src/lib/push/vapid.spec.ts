import { Buffer } from "node:buffer";
// @vitest-environment node
import { Duration, Redacted } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { pushSender } from "./vapid";

const site = "https://accounts.example";

it("proves to each push service who sends, with the key a page asked with", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.string({ minLength: 1 }),
      fc.webUrl({ validSchemes: ["https"], withFragments: false }),
      fc.integer({ min: 0, max: 4e12 }),
      fc.integer({ min: 1, max: 24 * 60 * 60 }),
      async (secret, endpoint, now, holds) => {
        const options = { site, headerHoldsFor: Duration.seconds(holds) };
        const { publicKey, authorize } = pushSender(
          Redacted.make(secret),
          options,
        );
        // The same secret always gives the same sender.
        expect(pushSender(Redacted.make(secret), options).publicKey).toBe(
          publicKey,
        );
        const header = await authorize(endpoint, now);
        const [, head = "", claims = "", signature = "", key] =
          /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header) ??
          [];
        expect(key).toBe(publicKey);
        const { aud, exp, sub } = JSON.parse(
          Buffer.from(claims, "base64url").toString(),
        );
        expect(aud).toBe(new URL(endpoint).origin);
        expect(sub).toBe(site);
        expect(exp).toBe(Math.floor(now / 1000) + holds);
        const algorithm = { name: "ECDSA", namedCurve: "P-256" };
        const known = await crypto.subtle.importKey(
          "raw",
          new Uint8Array(Buffer.from(publicKey, "base64url")),
          algorithm,
          false,
          ["verify"],
        );
        expect(
          await crypto.subtle.verify(
            { name: "ECDSA", hash: "SHA-256" },
            known,
            new Uint8Array(Buffer.from(signature, "base64url")),
            new TextEncoder().encode(`${head}.${claims}`),
          ),
        ).toBe(true);
      },
    ),
  );
});
