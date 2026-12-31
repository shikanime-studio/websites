import { tokensOf } from "@shikanime-studio/sdk/caller";
import { Effect, Option, Schema } from "effect";
import { IntroducedSchema, introductionScope } from "./introduction";

/** Someone that Accounts introduced, by their id there. */
export interface Introduced {
  readonly subject: string;
  readonly name: string;
  readonly email: string;
}

const readIntroduced = Schema.decodeUnknownOption(IntroducedSchema);

/**
 * Finds whom Accounts introduced to this app, from the headers of a request.
 * `null` for what is no introduction, is old, or was made for another app.
 */
export const introducedTo = (tokens: Parameters<typeof tokensOf>[0]) => {
  const read = tokensOf(tokens);
  return (headers: Headers) =>
    Effect.map(read(headers), (shown): Introduced | null => {
      if (!shown?.scopes.includes(introductionScope)) return null;
      return Option.match(readIntroduced(shown.claims), {
        onNone: () => null,
        onSome: ({ sub: subject, name, email }) => ({ subject, name, email }),
      });
    });
};
