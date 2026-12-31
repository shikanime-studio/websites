import type { SearchSource } from "@astryxdesign/core/Typeahead";
import type {
  KnownPerson,
  StudioPerson,
} from "@shikanime-studio/sorties-sdk/contract";
import type { PagePolicy } from "../policy";
import type { GuestItem } from "./guests";
import { NameSearch } from "@shikanime-studio/accounts-sdk/people";
import { Effect, Exit, Option, Schema } from "effect";
import { everyone, findGuests, withStudioPeople } from "./guests";

const nameIn = Schema.decodeUnknownOption(NameSearch);

/**
 * Whom to offer while someone types: the people they know, then those of
 * Accounts that `find` gives. Someone can type before `known` has arrived.
 */
export function guestSource(
  known: Effect.Effect<ReadonlyArray<typeof KnownPerson.Type>>,
  find: (
    name: string,
  ) => Effect.Effect<ReadonlyArray<typeof StudioPerson.Type>>,
  { typingPause }: Pick<PagePolicy, "typingPause">,
): SearchSource<GuestItem> {
  let typing = new AbortController();
  const answer = async (items: Effect.Effect<GuestItem[]>) => {
    const { signal } = typing;
    // Nobody waits for the answer to what was typed over.
    const found = await Effect.runPromiseExit(items, { signal });
    return Exit.isSuccess(found) ? found.value : [];
  };

  const inStudio = (text: string) => {
    const name = nameIn(text);
    // An address says who it is.
    return Option.isNone(name) || text.includes("@")
      ? Effect.succeed([])
      : Effect.flatMap(Effect.sleep(typingPause), () => find(name.value));
  };

  return {
    cancel: () => {
      typing.abort();
      typing = new AbortController();
    },
    search: (text) =>
      answer(
        Effect.map(
          Effect.all([known, inStudio(text)], { concurrency: "unbounded" }),
          ([people, found]) =>
            withStudioPeople(findGuests(text, people), found),
        ),
      ),
    bootstrap: () => answer(Effect.map(known, everyone)),
  };
}
