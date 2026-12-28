import { Effect, Schema } from "effect";

/** The person's answer did not reach Accounts, or what came back is wrong. */
export class ConsentFailed extends Schema.TaggedError<ConsentFailed>()(
  "ConsentFailed",
  { reason: Schema.String },
) {}

const failed = (reason: string) => () => new ConsentFailed({ reason });

const LEADING_QUESTION = /^\?/;
const WEB: ReadonlySet<string> = new Set(["https:", "http:"]);

/** Where to go once the decision is recorded. */
const readDecision = Schema.decodeUnknownEffect(
  Schema.Struct({ redirect: Schema.Literal(true), url: Schema.String }),
);

/**
 * Records whether an app is let in, and gives the address to go on to.
 *
 * `search` is the consent page's own query string. It is the signed
 * authorization request, whose signature the provider verifies before it
 * records the decision, so it goes on as it came.
 */
export const decide = Effect.fn("decide")(function* (
  accept: boolean,
  { search, origin }: Pick<Location, "search" | "origin">,
) {
  const oauth_query = search.replace(LEADING_QUESTION, "");
  if (!oauth_query) {
    return yield* Effect.fail(failed("Missing authorization request")());
  }
  const answer = yield* Effect.tryPromise({
    try: () =>
      fetch("/api/auth/oauth2/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ accept, oauth_query }),
      }),
    catch: failed("Consent request failed"),
  });
  if (!answer.ok) {
    return yield* Effect.fail(failed(`Consent failed (${answer.status})`)());
  }
  const body = yield* Effect.tryPromise({
    try: (): Promise<unknown> => answer.json(),
    catch: failed("Invalid consent response"),
  });
  const { url } = yield* Effect.mapError(
    readDecision(body),
    failed("Missing redirect target"),
  );
  const target = yield* Effect.try({
    try: () => new URL(url, origin),
    catch: failed("Unreadable redirect target"),
  });
  return WEB.has(target.protocol)
    ? target.toString()
    : yield* Effect.fail(failed("Unsafe redirect target")());
});
