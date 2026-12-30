import type { Language } from "@shikanime-studio/design/i18n";
import type { MessageKey } from "../../i18n/messages";
import { FileSize } from "@shikanime-studio/std";
import { ReadErrors, WriteErrors } from "@shikanime-studio/vfs";
import { Match, Schema } from "effect";
import { NoRoomHere } from "./drive-atoms";
import { LinksFull, LinkTooLarge } from "./drive-link";

const isKnown = Schema.is(
  Schema.Union([
    ...ReadErrors,
    ...WriteErrors,
    LinkTooLarge,
    LinksFull,
    NoRoomHere,
  ]),
);

/** The words, and what goes in their blanks. */
type Message = [key: MessageKey, blanks?: Record<string, string>];

/** What to tell someone when the drive could not do it. */
export function messageOf(error: unknown, language: Language): Message {
  if (!isKnown(error)) return ["problem.unknown"];
  return Match.value(error).pipe(
    Match.tagsExhaustive({
      BadName: ({ name }): Message => ["problem.badName", { name }],
      Changed: (): Message => ["problem.changed"],
      Denied: (): Message => ["problem.denied"],
      Full: (): Message => ["problem.full"],
      LinksFull: (): Message => ["problem.linksFull"],
      LinkTooLarge: ({ limit }): Message => [
        "problem.linkTooLarge",
        { limit: FileSize.format(limit, language) },
      ],
      NameTaken: ({ name }): Message => ["problem.nameTaken", { name }],
      NoRoomHere: (): Message => ["problem.noRoomHere"],
      NotFound: (): Message => ["problem.notFound"],
      StudioFull: (): Message => ["problem.studioFull"],
      Unavailable: (): Message => ["problem.unavailable"],
      WrongSize: (): Message => ["problem.wrongSize"],
    }),
  );
}
