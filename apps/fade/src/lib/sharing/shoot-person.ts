import type {
  NewShootPerson,
  ShootTask,
} from "@shikanime-studio/fade-sdk/shoot";
import { NewShootPersonSchema } from "@shikanime-studio/fade-sdk/shoot";
import { Schema } from "effect";

const readNew = Schema.decodeOption(NewShootPersonSchema);

/**
 * Someone for a shoot, from what was written in one field: a name, or an
 * address to invite. Everyone on the shoot sees the name, so of an address it
 * is only what is before the "@".
 */
export function personFrom(written: string, task: ShootTask) {
  const text = written.trim();
  const at = text.indexOf("@");
  return at === -1
    ? readNew({ name: text, task, email: null })
    : readNew({ name: text.slice(0, at), task, email: text });
}

/** Whether two are the same person doing the same, so that one is enough. */
export const isSamePerson = (
  one: NewShootPerson,
  other: NewShootPerson,
): boolean =>
  one.task === other.task &&
  (one.email ?? one.name).toLowerCase() ===
    (other.email ?? other.name).toLowerCase();
