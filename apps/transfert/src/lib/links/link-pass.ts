import type { Redacted } from "effect";
import type { Transfer } from "../transfer-store";
import { Signature } from "@shikanime-studio/std";
import { parseCookies } from "better-auth/cookies";
import { verifyPassword } from "better-auth/crypto";
import { Effect } from "effect";

/**
 * Who said the password of a link has a pass for it: a cookie that only this
 * server can write, so that each picture and each download is let through
 * without asking again. Another password makes the passes of the old one void.
 */

type Locked = Pick<Transfer, "id" | "passwordHash" | "userId"> & {
  /** It came by a request, and is only for who asked. */
  readonly isReceived: boolean;
};

/** The password is in it by its hash, which has a salt of its own. */
const signed = ({ id, passwordHash }: Locked) =>
  ["link-pass", id, passwordHash] as const;

const nameOf = ({ id }: Pick<Transfer, "id">) => `link-pass-${id}`;

/** The cookie for who gave the right password, or null for a wrong one. */
export async function passFor(
  secret: Redacted.Redacted,
  link: Locked,
  password: string,
): Promise<{ readonly name: string; readonly value: string } | null> {
  const { passwordHash } = link;
  if (passwordHash === null) return null;
  if (!(await verifyPassword({ hash: passwordHash, password }))) return null;
  return {
    name: nameOf(link),
    value: await Effect.runPromise(Signature.sign(secret, signed(link))),
  };
}

/** Whether these headers come from someone who may see what is behind it. */
export async function mayOpen(
  secret: Redacted.Redacted,
  link: Locked,
  headers: Headers,
  viewerOf: (headers: Headers) => Promise<{ readonly id: string } | null>,
): Promise<boolean> {
  const isOwner = async () => (await viewerOf(headers))?.id === link.userId;
  // Whoever sent it knows the address, and could give it to anyone.
  if (link.isReceived) return isOwner();
  if (link.passwordHash === null) return true;
  const pass = parseCookies(headers.get("cookie") ?? "").get(nameOf(link));
  if (await Effect.runPromise(Signature.isSigned(secret, signed(link), pass)))
    return true;
  // The sender knows the password, and is not asked for it.
  return isOwner();
}
