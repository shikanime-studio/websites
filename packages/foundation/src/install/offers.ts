import { Data, Effect, Schema, SubscriptionRef } from "effect";

/** What the person answered to the browser. */
export const AnswerSchema = Schema.Struct({
  outcome: Schema.Literals(["accepted", "dismissed"]),
});
const readAnswer = Schema.decodeUnknownEffect(AnswerSchema);

/** The event with which a browser lets a page ask, once. */
export interface Offer {
  readonly prompt: () => unknown;
}

/** What the browser has said about installing the app since the page opened. */
export type Heard = Data.TaggedEnum<{
  Nothing: object;
  Offered: { readonly offer: Offer };
  Installed: object;
}>;
// eslint-disable-next-line ts/no-redeclare
export const Heard = Data.taggedEnum<Heard>();

const canPrompt = (event: Event): event is Event & Offer =>
  "prompt" in event && typeof event.prompt === "function";

export const heardRef = Effect.runSync(
  SubscriptionRef.make<Heard>(Heard.Nothing()),
);

const hear = (heard: Heard) => {
  Effect.runSync(SubscriptionRef.set(heardRef, heard));
};

/**
 * Asks in the window of the browser. An offer is good for one time, so it is
 * gone after that, until the browser makes another.
 */
export const ask = (offer: Offer) =>
  Effect.tryPromise(async () => offer.prompt()).pipe(
    Effect.flatMap(readAnswer),
    Effect.map(({ outcome }) => outcome),
    Effect.tap((outcome) =>
      Effect.sync(() => {
        hear(outcome === "accepted" ? Heard.Installed() : Heard.Nothing());
      }),
    ),
  );

// The browser says it once, and maybe before anything of the page is shown. So
// this listens as soon as it is loaded.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    if (!canPrompt(event)) return;
    // Otherwise some browsers show a bar of their own, on the first visit.
    event.preventDefault();
    hear(Heard.Offered({ offer: event }));
  });
  window.addEventListener("appinstalled", () => {
    hear(Heard.Installed());
  });
}
