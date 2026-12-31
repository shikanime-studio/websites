import type { CreditEntry } from "@shikanime-studio/accounts-sdk/own-credit";
import type { Duration } from "effect";
import type { Atom } from "effect/reactivity/Atom";
import { paymentEntryId } from "@shikanime-studio/accounts-sdk/own-credit";
import { Data, Effect, Schedule } from "effect";
import { isWaiting } from "effect/reactivity/AsyncResult";
import { family, make } from "effect/reactivity/Atom";

/** What is known of the payment that someone comes back from. */
export type Arrival = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  None: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Arriving: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Late: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Arrival = Data.taggedEnum<Arrival>();

interface ArrivalOptions {
  /** What is there of the credit, read again when it is refreshed. */
  readonly entriesAtom: Atom<readonly CreditEntry[]>;
  /** The time between two times that it is asked for. */
  readonly often: Duration.Input;
  /** After this it is not asked for any more. */
  readonly patience: Duration.Input;
}

/**
 * How far a payment is, by the session of Stripe that it was made in. Stripe
 * tells Accounts apart from the page, so the credit is asked for again for a
 * while. That ends with the payment, as nothing reads the wait from then on.
 */
export const arrivals = ({ entriesAtom, often, patience }: ArrivalOptions) => {
  const askingAtom = family((_session: string) =>
    make((get) =>
      Effect.sync(() => get.refresh(entriesAtom)).pipe(
        Effect.schedule(Schedule.spaced(often)),
        Effect.timeoutOption(patience),
      ),
    ),
  );
  return family((session: string) =>
    make((get): Arrival => {
      const id = paymentEntryId(session);
      if (get(entriesAtom).some((entry) => entry.id === id))
        return Arrival.None();
      return isWaiting(get(askingAtom(session)))
        ? Arrival.Arriving()
        : Arrival.Late();
    }),
  );
};
