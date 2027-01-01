import type { AddedEffect } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { LiveModule } from "../live/live-modules";
import type { Values } from "../plugins/tried";
import type { AddedSkill } from "./skills";
import { Data } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** What the assistant made, which is nowhere until the person keeps it. */

export type Offered = Data.TaggedEnum<{
  Effect: {
    readonly source: string;
    readonly effect: AddedEffect;
    readonly shown: Values;
  };
  Skill: { readonly skill: AddedSkill };
  Module: { readonly live: LiveModule };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Offered = Data.taggedEnum<Offered>();

export interface Offer {
  readonly id: string;
  /** What was asked when it was made. */
  readonly exchange: string;
  /** What the assistant says of it. */
  readonly said: string;
  readonly offered: Offered;
  readonly state: "open" | "kept" | "dropped";
}

/** The ask that what is made belongs to. */
export const exchangeAtom = keepAlive(make(""));

export const offersAtom = keepAlive(make<ReadonlyArray<Offer>>([]));

/** Puts something before the person, who decides. */
export const offer = (
  registry: AtomRegistry,
  { offered, said }: Pick<Offer, "offered" | "said">,
): void =>
  registry.update(offersAtom, (offers) => [
    ...offers,
    {
      ...{ id: crypto.randomUUID(), exchange: registry.get(exchangeAtom) },
      ...{ offered, said, state: "open" as const },
    },
  ]);

/** Only an open one can be decided, and only once. */
export const decided = (
  offers: ReadonlyArray<Offer>,
  id: string,
  state: "kept" | "dropped",
): ReadonlyArray<Offer> =>
  offers.map((one) =>
    one.id === id && one.state === "open" ? { ...one, state } : one,
  );

export const openOffer = (
  offers: ReadonlyArray<Offer>,
  id: string,
): Offer | undefined =>
  offers.find((one) => one.id === id && one.state === "open");
