import type { Caller } from "@shikanime-studio/app/access/caller";
import type { Profile } from "./projects-server";
import { Effect, Schema } from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import { ACCOUNTS_SITE } from "../config";

const ProfileSchema = Schema.Struct({
  sub: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  picture: Schema.optional(Schema.NullOr(Schema.String)),
});

/** What Accounts says of someone to the app that asks in their name. */
export const profileOf = ({
  subject,
  token,
}: Caller): Promise<Profile | null> =>
  HttpClient.execute(
    HttpClientRequest.get(`${ACCOUNTS_SITE}/api/auth/oauth2/userinfo`).pipe(
      HttpClientRequest.bearerToken(token),
    ),
  ).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap(HttpClientResponse.schemaBodyJson(ProfileSchema)),
    Effect.map(({ sub, name, picture = null }) =>
      sub === subject ? { name, image: picture } : null,
    ),
    Effect.timeout("10 seconds"),
    Effect.tapError((error) => Effect.logWarning("Accounts:", error)),
    Effect.orElseSucceed(() => null),
    Effect.provide(FetchHttpClient.layer),
    Effect.runPromise,
  );
