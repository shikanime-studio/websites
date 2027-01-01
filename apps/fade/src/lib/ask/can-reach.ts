import { Effect, Schema } from "effect";

/** What the browser calls the access to programs of this computer. */
const Loopback = "loopback-network";

const Status = Schema.Struct({
  state: Schema.Literals(["granted", "denied", "prompt"]),
});

/**
 * Whether the person, or who manages the browser, said no to it. A browser that
 * doesn't know of such an access doesn't keep anyone from it either. It goes
 * without the types of the DOM, which don't have that name yet.
 */
export const isComputerRefused: Effect.Effect<boolean> = Effect.tryPromise(
  async (): Promise<unknown> =>
    Reflect.apply(navigator.permissions.query, navigator.permissions, [
      { name: Loopback },
    ]),
).pipe(
  Effect.flatMap(Schema.decodeUnknownEffect(Status)),
  Effect.map(({ state }) => state === "denied"),
  Effect.orElseSucceed(() => false),
);
