import type { AppUsageType } from "@shikanime-studio/accounts-sdk/usage";
import type { TokenPolicy } from "../policy";
import { askApp } from "@shikanime-studio/sdk/ask";
import { usagePath, UsageRpcs, usageScope } from "@shikanime-studio/sdk/usage";
import { Duration, Effect, Record } from "effect";

interface UsageOptions extends Pick<
  TokenPolicy,
  "usageHoldsFor" | "usagePatience"
> {
  /** Where the apps are that say what people use of them. */
  readonly sites: Readonly<Record<AppUsageType["app"], string>>;
  /** Signs what an app can check to be from Accounts. */
  readonly sign: (claims: Record<string, unknown>) => Promise<string>;
}

/** What someone uses of each app. One that does not answer holds up no other. */
export const usageOf = (
  person: string,
  { sites, sign, usageHoldsFor, usagePatience }: UsageOptions,
): Effect.Effect<readonly AppUsageType[]> =>
  Effect.forEach(
    Record.toEntries(sites),
    ([app, site]) =>
      Effect.gen(function* () {
        const now = Math.floor(Date.now() / 1000);
        const token = yield* Effect.tryPromise(() =>
          sign({
            sub: person,
            aud: site,
            client_id: "accounts",
            scope: usageScope,
            iat: now,
            // Only for the call that it is made for.
            exp: now + Duration.toSeconds(usageHoldsFor),
          }),
        );
        return yield* askApp(
          UsageRpcs,
          { url: `${site}${usagePath}`, token, within: usagePatience },
          (asked) => asked.usage(),
        );
      }).pipe(
        Effect.map((uses) => ({ _tag: "Answered" as const, app, uses })),
        Effect.catch((error) =>
          Effect.logError(`${app} gave no usage:`, error).pipe(
            Effect.as({ _tag: "Away" as const, app }),
          ),
        ),
      ),
    { concurrency: "unbounded" },
  );
