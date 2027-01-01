import type { OwnKey } from "@shikanime-studio/harness";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Deferred, Effect } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { keptAtom, letLookAtom } from "./accounts";

/**
 * Whether a model at a provider may see the photos, and learn what they are
 * called. The person is asked the first time that it wants to.
 */

interface LookRequest {
  readonly provider: OwnKey.ProviderId;
  readonly reply: Deferred.Deferred<"yes" | "no">;
}

const lookRequestAtom = keepAlive(make<LookRequest | null>(null));

/** The provider that waits for an answer of the person, or null. */
export const wantsToLookAtom = make(
  (get) => get(lookRequestAtom)?.provider ?? null,
);

/** A yes holds for this provider from now on, and a no for this ask. */
export const answerLookAtom = writable(
  () => null,
  (ctx, answer: "yes" | "no") => {
    const request = ctx.get(lookRequestAtom);
    if (!request) return;
    if (answer === "yes") {
      ctx.set(letLookAtom, { provider: request.provider, may: "look" });
    }
    Effect.runSync(Deferred.succeed(request.reply, answer));
  },
);

export const mayLook = (
  registry: AtomRegistry,
  provider: OwnKey.ProviderId,
): boolean => registry.get(keptAtom).lookers?.includes(provider) ?? false;

/** Waits for the person, unless they said yes before. */
export const askToLook = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  provider: OwnKey.ProviderId,
) {
  if (mayLook(registry, provider)) return "yes" as const;
  const reply = yield* Deferred.make<"yes" | "no">();
  registry.set(lookRequestAtom, { provider, reply });
  return yield* Deferred.await(reply).pipe(
    Effect.ensuring(Effect.sync(() => registry.set(lookRequestAtom, null))),
  );
});
