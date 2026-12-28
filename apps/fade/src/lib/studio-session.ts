import type { StudioUser } from "@shikanime-studio/app/auth/session";
import { StudioUserSchema } from "@shikanime-studio/app/auth/session";
import { Option, Result, Schema } from "effect";
import { Base64Url } from "effect/encoding";

/**
 * Fade has no database: the editor works on local files, so the studio
 * identity is a signed cookie rather than a server session row.
 *
 * The cookie is `<base64url(claims)>.<hmac>`; the HMAC key is a Worker secret,
 * so a forged cookie cannot be minted by the browser.
 */

const Claims = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(Schema.fromJsonString(StudioUserSchema)),
);

const encoder = new TextEncoder();
const Algorithm = { name: "HMAC", hash: "SHA-256" };

const keyOf = (secret: string, use: "sign" | "verify") =>
  crypto.subtle.importKey("raw", encoder.encode(secret), Algorithm, false, [
    use,
  ]);

export async function signSession(
  secret: string,
  user: StudioUser,
): Promise<string> {
  const claims = Schema.encodeSync(Claims)(user);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await keyOf(secret, "sign"),
    encoder.encode(claims),
  );
  return `${claims}.${Base64Url.encode(new Uint8Array(signature))}`;
}

export async function readSession(
  secret: string,
  cookie: string | undefined,
): Promise<StudioUser | null> {
  const [claims, text, ...rest] = cookie?.split(".") ?? [];
  if (!claims || !text || rest.length > 0) return null;
  const signature = Base64Url.decode(text);
  if (Result.isFailure(signature)) return null;
  // In a time that does not tell how much of it is right.
  const isOurs = await crypto.subtle.verify(
    "HMAC",
    await keyOf(secret, "verify"),
    new Uint8Array(signature.success),
    encoder.encode(claims),
  );
  if (!isOurs) return null;
  return Option.getOrNull(Schema.decodeUnknownOption(Claims)(claims));
}
