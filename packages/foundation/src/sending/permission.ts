import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Effect, Schema } from "effect";
import { sendPath } from "./contract";
import { NoAnswer, NoTab } from "./failures";

const Started = Schema.Struct({ url: Schema.String });
const readStarted = Schema.decodeUnknownEffect(Started);

/** What Better Auth of the app is asked, to begin either of them. */
const doors = {
  NotSignedIn: { path: "/api/auth/sign-in/social", provider: "accounts" },
  NotConnected: {
    path: "/api/auth/link-social",
    provider: accessProviderOf("transfert"),
  },
} as const;
export type Door = keyof typeof doors;

/**
 * Opens a tab where someone signs in, or lets this app use Transfert. The page
 * that they are on stays as it is, with what they are about to send.
 */
export const openDoor = (door: Door): Effect.Effect<void, NoAnswer | NoTab> =>
  Effect.gen(function* () {
    // Before anything is asked: a browser opens tabs only right after a press.
    const tab = window.open("about:blank", "_blank");
    if (!tab) return yield* new NoTab();
    const { path, provider } = doors[door];
    yield* Effect.tryPromise(async (signal) => {
      const answer = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          callbackURL: sendPath,
          errorCallbackURL: `${sendPath}?error=refused`,
          disableRedirect: true,
        }),
        signal,
      });
      const body: unknown = await answer.json();
      return body;
    }).pipe(
      Effect.flatMap(readStarted),
      Effect.timeout("15 seconds"),
      Effect.tap(({ url }) =>
        Effect.sync(() => {
          tab.location.href = url;
        }),
      ),
      Effect.tapError(() => Effect.sync(() => tab.close())),
      Effect.mapError((cause) => new NoAnswer({ cause })),
    );
  });
