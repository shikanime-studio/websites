import { formatBytes } from "@shikanime-studio/preview";
import { ReadErrors, WriteErrors } from "@shikanime-studio/vfs";
import { Match, Schema } from "effect";
import { LinksFull, LinkTooLarge } from "./drive-link";

const isKnown = Schema.is(
  Schema.Union([...ReadErrors, ...WriteErrors, LinkTooLarge, LinksFull]),
);

/** What to tell someone when the drive could not do it. */
export function messageOf(error: unknown): string {
  if (!isKnown(error)) return "Something went wrong. Try again.";
  return Match.value(error).pipe(
    Match.tagsExhaustive({
      BadName: ({ name }) => `“${name}” can't be a name. Try another one.`,
      Changed: () => "The file changed in the meantime. Look at it again.",
      Denied: () => "You are signed out, or have no drive.",
      Full: () => "There is not enough room left in the drive.",
      LinksFull: () =>
        "Your links hold as much as they can. Revoke one, or wait for one to expire.",
      LinkTooLarge: ({ limit }) =>
        `A link holds up to ${formatBytes(limit)}. Choose fewer files.`,
      NameTaken: ({ name }) => `There is already something called “${name}”.`,
      NotFound: () => "It is not there any more.",
      Unavailable: () => "The drive did not answer. Try again.",
      WrongSize: () => "The file changed while it was sent. Try again.",
    }),
  );
}
