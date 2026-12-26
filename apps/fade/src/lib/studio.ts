import { Effect, Schema } from "effect";
import { make } from "effect/reactivity/Atom";

const SessionResponseSchema = Schema.Struct({
  user: Schema.NullOr(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      email: Schema.String,
      image: Schema.NullOr(Schema.String),
    }),
  ),
});

const fetchStudioSession = Effect.tryPromise({
  try: (signal) =>
    fetch("/api/studio/session", { signal }).then(async (response) => {
      if (!response.ok) return null;
      const body: unknown = await response.json();
      return Schema.decodeUnknownSync(SessionResponseSchema)(body).user;
    }),
  catch: () => null,
});

/** The signed-in studio identity, or null when Fade is used anonymously. */
export const studioSessionAtom = make(fetchStudioSession);

export async function signOutOfStudio(): Promise<void> {
  await fetch("/api/studio/logout", { method: "POST" });
  window.location.reload();
}

export const signInPage = "/api/studio/login";
