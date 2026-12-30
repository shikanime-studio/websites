import type { Transfer } from "../transfer-store";
import { parseCookies } from "better-auth/cookies";
import { verifyPassword } from "better-auth/crypto";
import { Option, Schema } from "effect";

/**
 * Who said the password of a link has a pass for it: a cookie that only this
 * server can write, so that each picture and each download is let through
 * without asking again. Another password makes the passes of the old one void.
 */

type Locked = Pick<Transfer, "id" | "passwordHash" | "userId">;

const encoder = new TextEncoder();
const algorithm = { name: "HMAC", hash: "SHA-256" };

const keyOf = (secret: string) =>
  crypto.subtle.importKey("raw", encoder.encode(secret), algorithm, false, [
    "sign",
    "verify",
  ]);

const Hex = Schema.Uint8ArrayFromHex;
const readHex = Schema.decodeUnknownOption(Hex);
const writeHex = Schema.encodeSync(Hex);

/** The password is in it by its hash, which has a salt of its own. */
const signed = ({ id, passwordHash }: Locked) =>
  encoder.encode(JSON.stringify(["link-pass", id, passwordHash]));

const nameOf = ({ id }: Pick<Transfer, "id">) => `link-pass-${id}`;

/** The cookie for who gave the right password, or null for a wrong one. */
export async function passFor(
  secret: string,
  link: Locked,
  password: string,
): Promise<{ readonly name: string; readonly value: string } | null> {
  const { passwordHash } = link;
  if (passwordHash === null) return null;
  if (!(await verifyPassword({ hash: passwordHash, password }))) return null;
  const signature = await crypto.subtle.sign(
    algorithm,
    await keyOf(secret),
    signed(link),
  );
  return {
    name: nameOf(link),
    value: writeHex(new Uint8Array(signature)),
  };
}

/** Whether these headers come from someone who may see what is behind it. */
export async function mayOpen(
  secret: string,
  link: Locked,
  headers: Headers,
  viewerOf: (headers: Headers) => Promise<{ readonly id: string } | null>,
): Promise<boolean> {
  if (link.passwordHash === null) return true;
  const pass = parseCookies(headers.get("cookie") ?? "").get(nameOf(link));
  const signature = readHex(pass);
  const isOurs =
    Option.isSome(signature) &&
    (await crypto.subtle.verify(
      algorithm,
      await keyOf(secret),
      new Uint8Array(signature.value),
      signed(link),
    ));
  if (isOurs) return true;
  // The sender knows the password, and is not asked for it.
  return (await viewerOf(headers))?.id === link.userId;
}
