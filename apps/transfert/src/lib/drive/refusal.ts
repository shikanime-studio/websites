import { Denied } from "@shikanime-studio/vfs";
import { Schema } from "effect";

const isDenied = Schema.is(Denied);

/**
 * Why a folder does not open: it can't be read, only its owner may (`private`),
 * only the people of the project may (`members`), or Transfert has yet to be
 * shown the projects (`connect`).
 */
export type Refusal = "connect" | "members" | "private" | "unreadable";

export function refusalOf(
  error: unknown,
  where: {
    readonly project: string | null;
    readonly isSignedIn: boolean;
    readonly isNotConnected: boolean;
  },
): Refusal {
  if (!isDenied(error)) return "unreadable";
  if (where.project === null) return "private";
  return where.isSignedIn && where.isNotConnected ? "connect" : "members";
}
