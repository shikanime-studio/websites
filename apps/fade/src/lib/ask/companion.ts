import type { Messages } from "@shikanime-studio/companion";
import type { Scope } from "effect";
import { Companion as Page } from "@shikanime-studio/companion";
import { Model } from "@shikanime-studio/harness";
import { Data, Effect, Queue, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, make } from "effect/reactivity/Atom";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { PAGE_POLICY } from "../config";
import { isNobodyAtom, programKeyAtom } from "../program-key";
import { keptAtom } from "./accounts";
import { isComputerRefused } from "./can-reach";

/**
 * The program on the person's computer that starts an assistant which is there,
 * such as Codex. Fade only looks for it once they said so, since the browser
 * then asks them whether it may.
 */

/* eslint-disable ts/no-empty-object-type -- Data.taggedEnum requires {} members */
export type Companion = Data.TaggedEnum<{
  Off: {};
  /** Nobody is signed in to Accounts here, so no program could be theirs. */
  SignedOut: {};
  /** It isn't running, nobody signed in to it, or it is not yet found. */
  Away: {};
  /** The browser keeps Fade away from it. */
  Refused: {};
  /** It is there, and goes on with nobody: `wrongSecret` is another account. */
  TurnedAway: { readonly reason: Page.TurnedAway["reason"] };
  Here: { readonly assistants: ReadonlyArray<Messages.Found> };
}>;
/* eslint-enable ts/no-empty-object-type */
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Companion = Data.taggedEnum<Companion>();

/** A browser says nothing of its refusal to who tries, so it is asked. */
const whyAway = Effect.map(isComputerRefused, (isRefused) =>
  isRefused ? Companion.Refused() : Companion.Away(),
);

/** Looks for it again and again, and stays with it for as long as it is there. */
const watch = (options: Page.PageOptions) =>
  Stream.callback<Companion>((queue) => {
    const tell = (companion: Companion) => Queue.offer(queue, companion);
    return Effect.gen(function* () {
      const { assistants, closed } = yield* Page.open(options);
      yield* tell(Companion.Here({ assistants }));
      yield* closed;
    }).pipe(
      Effect.scoped,
      Effect.matchEffect({
        onSuccess: () => tell(Companion.Away()),
        onFailure: (error) =>
          error._tag === "TurnedAway"
            ? tell(Companion.TurnedAway({ reason: error.reason }))
            : Effect.flatMap(whyAway, tell),
      }),
      Effect.andThen(Effect.sleep(PAGE_POLICY.round.companion)),
      Effect.forever,
      Effect.provide(layerWebSocketConstructorGlobal),
    );
  });

const watchedAtom = make((get) => {
  const secret = get(programKeyAtom);
  return secret === null
    ? Stream.never
    : watch({ port: PAGE_POLICY.companion.port, secret });
});

const isWantedAtom = make((get) => get(keptAtom).companion === "on");

/**
 * Kept, so that the connection outlasts a change of who looks at it. An ask that
 * goes on would stop with it. It ends once the person wants it no more.
 */
export const companionAtom = keepAlive(
  make((get): Companion => {
    if (get(isNobodyAtom)) return Companion.SignedOut();
    if (!get(isWantedAtom)) return Companion.Off();
    return AsyncResult.getOrElse(get(watchedAtom), () => Companion.Away());
  }),
);

/** An assistant there, as the harness has it. */
export const openAssistant = (
  assistant: Messages.AssistantId,
  secret: string | null,
): Effect.Effect<
  Effect.Success<ReturnType<typeof Page.start>>,
  Model.ModelFailed,
  Scope.Scope
> =>
  secret === null
    ? Effect.fail(new Model.ModelFailed({ reason: "away", message: "No key" }))
    : Page.start(assistant, { port: PAGE_POLICY.companion.port, secret }).pipe(
        Effect.provide(layerWebSocketConstructorGlobal),
        Effect.mapError(
          ({ message }) => new Model.ModelFailed({ reason: "away", message }),
        ),
      );
