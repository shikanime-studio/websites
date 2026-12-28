// @vitest-environment node
import { Buffer } from "node:buffer";
import { createDecipheriv, createECDH, hkdfSync } from "node:crypto";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sealed } from "./sealed";

const fromBase64 = (text: string) =>
  new Uint8Array(Buffer.from(text, "base64url"));

/** What a browser does, written apart from what is tested, on Node's own. */
function opened(
  message: Uint8Array,
  browser: ReturnType<typeof createECDH>,
  auth: Uint8Array,
): string {
  const all = Buffer.from(message);
  const salt = all.subarray(0, 16);
  const theirs = all.subarray(21, 21 + (all[20] ?? 0));
  const hidden = all.subarray(21 + theirs.length);
  const secret = Buffer.from(
    hkdfSync(
      "sha256",
      browser.computeSecret(theirs),
      auth,
      Buffer.concat([
        Buffer.from("WebPush: info\0"),
        browser.getPublicKey(),
        theirs,
      ]),
      32,
    ),
  );
  const part = (name: string, length: number) =>
    Buffer.from(
      hkdfSync("sha256", secret, salt, `Content-Encoding: ${name}\0`, length),
    );
  const open = createDecipheriv(
    "aes-128-gcm",
    part("aes128gcm", 16),
    part("nonce", 12),
  );
  open.setAuthTag(hidden.subarray(-16));
  const text = Buffer.concat([
    open.update(hidden.subarray(0, -16)),
    open.final(),
  ]);
  expect(text.at(-1)).toBe(2);
  return text.subarray(0, -1).toString();
}

describe("a sealed message", () => {
  it("is read by the browser it is for, and by no other", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ unit: "grapheme", maxLength: 600 }),
        fc.uint8Array({ minLength: 16, maxLength: 16 }),
        async (text, auth) => {
          const [browser, other] = [
            createECDH("prime256v1"),
            createECDH("prime256v1"),
          ];
          browser.generateKeys();
          other.generateKeys();
          const message = await sealed(text, {
            publicKey: browser.getPublicKey("base64url"),
            auth: Buffer.from(auth).toString("base64url"),
          });
          expect(opened(message, browser, auth)).toBe(text);
          expect(() => opened(message, other, auth)).toThrow();
        },
      ),
    );
  });

  it("is the one in the standard, for what the standard gives", async () => {
    // RFC 8291, section 5.
    const point = fromBase64(
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    );
    const text = (from: number, to: number) =>
      Buffer.from(point.subarray(from, to)).toString("base64url");
    const jwk = {
      kty: "EC",
      crv: "P-256",
      x: text(1, 33),
      y: text(33, 65),
    };
    const curve = { name: "ECDH", namedCurve: "P-256" };
    const keys = {
      publicKey: await crypto.subtle.importKey("jwk", jwk, curve, true, []),
      privateKey: await crypto.subtle.importKey(
        "jwk",
        { ...jwk, d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" },
        curve,
        true,
        ["deriveBits"],
      ),
    };
    const message = await sealed(
      "When I grow up, I want to be a watermelon",
      {
        publicKey:
          "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
        auth: "BTBZMqHH6r4Tts7J_aSIgg",
      },
      { keys, salt: fromBase64("DGv6ra1nlYgDCS1FRnbzlw") },
    );
    expect(Buffer.from(message).toString("base64url")).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });
});
