/* eslint-disable unicorn/throw-new-error -- this declares a class, nothing is thrown */
import { Denied } from "@shikanime-studio/vfs";
import { Clock, Effect, Option, Schema } from "effect";
import { GOOGLE_CLIENT_ID } from "../config";

/**
 * Access to someone's Google Drive. It stays in this tab: no server of the
 * studio sees it. Google gives it for about an hour, and again only after a
 * click, since it opens a window.
 */

/** Only the files that Fade made. */
const Scope = "https://www.googleapis.com/auth/drive.file";
const Script = "https://accounts.google.com/gsi/client";
const Key = "fade-google";
/** An upload that begins now should not find it expired. */
const Margin = 60_000;

const Access = Schema.Struct({
  token: Schema.String,
  /** In milliseconds. */
  until: Schema.Finite,
});
const Kept = Schema.fromJsonString(Access);

/** The window was closed, or the script of Google did not load. */
export class GoogleRefused extends Schema.TaggedError<GoogleRefused>()(
  "GoogleRefused",
  { message: Schema.String },
) {}

interface Answer {
  readonly access_token?: string;
  readonly expires_in?: number | string;
  readonly scope?: string;
  readonly error?: string;
}

/** The part of Google's script that is used here. */
interface GoogleScript {
  readonly accounts: {
    readonly oauth2: {
      readonly initTokenClient: (options: {
        readonly client_id: string;
        readonly scope: string;
        readonly callback: (answer: Answer) => void;
        readonly error_callback: (error: { readonly type: string }) => void;
      }) => { readonly requestAccessToken: () => void };
    };
  };
}

const loaded = () => (window as { google?: GoogleScript }).google;

/** Fails with `Denied` when there is none, or not for much longer. */
export const googleToken: Effect.Effect<string, Denied> = Effect.gen(
  function* () {
    const text = yield* Effect.sync(() => sessionStorage.getItem(Key));
    const access = Schema.decodeUnknownOption(Kept)(text);
    const now = yield* Clock.currentTimeMillis;
    return Option.isSome(access) && access.value.until - Margin > now
      ? access.value.token
      : yield* new Denied();
  },
);

/** Do it before the click: a window that opens late is blocked. */
export const loadGoogle: Effect.Effect<GoogleScript, GoogleRefused> =
  Effect.callback((resume) => {
    const present = loaded();
    if (present) return resume(Effect.succeed(present));
    const refuse = () =>
      resume(Effect.fail(new GoogleRefused({ message: "No script" })));
    const script = document.createElement("script");
    script.src = Script;
    script.async = true;
    script.onload = () => {
      const google = loaded();
      if (google) resume(Effect.succeed(google));
      else refuse();
    };
    script.onerror = () => {
      // The next click tries it again.
      script.remove();
      refuse();
    };
    document.head.appendChild(script);
  });

/** Asks for access in a window of Google. Run it in a click. */
export const connectGoogle: Effect.Effect<void, GoogleRefused> = Effect.gen(
  function* () {
    const google = yield* loadGoogle;
    const answer = yield* Effect.callback<Answer, GoogleRefused>((resume) => {
      google.accounts.oauth2
        .initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: Scope,
          callback: (given) => resume(Effect.succeed(given)),
          error_callback: ({ type }) =>
            resume(Effect.fail(new GoogleRefused({ message: type }))),
        })
        .requestAccessToken();
    });
    const { access_token: token, scope = "", expires_in: seconds } = answer;
    // One can say yes to the window, and no to the files.
    if (!token || !scope.split(" ").includes(Scope)) {
      return yield* new GoogleRefused({ message: answer.error ?? "No access" });
    }
    const until = (yield* Clock.currentTimeMillis) + Number(seconds) * 1000;
    yield* Effect.sync(() =>
      sessionStorage.setItem(Key, Schema.encodeSync(Kept)({ token, until })),
    );
  },
);

export const forgetGoogle: Effect.Effect<void> = Effect.sync(() =>
  sessionStorage.removeItem(Key),
);
