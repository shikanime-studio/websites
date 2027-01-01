import type {
  OwnItemType,
  OwnMerchType,
} from "@shikanime-studio/reiya-sdk/own-merch";
import {
  WrittenArtist,
  WrittenItem,
} from "@shikanime-studio/reiya-sdk/own-merch";
import { Option, Schema } from "effect";

/** What is typed in the forms of an artist, and what it means. */

const LineEnd = /\r?\n/;
const Scheme = /^[a-z][a-z\d+.-]*:/i;

/** An address as people type it: `booth.pm` is one. */
const withScheme = (typed: string) =>
  Scheme.test(typed) ? typed : `https://${typed}`;

const lines = (typed: string) =>
  typed
    .split(LineEnd)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map(withScheme);

export interface ArtistDraft {
  readonly name: string;
  readonly about: string;
  /** One address on each line. */
  readonly links: string;
  readonly conventions: readonly string[];
}

export const artistDraft = (
  artist: OwnMerchType["artist"],
  /** What they are called in their account, to begin with. */
  usualName: string,
): ArtistDraft => ({
  name: artist?.name ?? usualName,
  about: artist?.about ?? "",
  links: artist?.links.join("\n") ?? "",
  conventions: artist?.conventions ?? [],
});

const decodeArtist = Schema.decodeUnknownOption(WrittenArtist);
export const readArtistDraft = ({ links, ...draft }: ArtistDraft) =>
  decodeArtist({ ...draft, links: lines(links) });

export interface ItemDraft {
  readonly name: string;
  readonly about: string;
  readonly category: string | null;
  readonly amount: number | null;
  readonly currency: string;
  readonly shopUrl: string;
  readonly availability: OwnItemType["availability"];
  readonly pictures: OwnItemType["pictures"];
}

export const itemDraft = (
  item: OwnItemType | undefined,
  usualCurrency: string,
): ItemDraft => ({
  name: item?.name ?? "",
  about: item?.about ?? "",
  category: item?.category ?? null,
  amount: item?.price?.from ?? null,
  currency: item?.price?.currency ?? usualCurrency,
  shopUrl: item?.shopUrl ?? "",
  availability: item?.availability ?? "available",
  pictures: item?.pictures ?? [],
});

const decodeItem = Schema.decodeUnknownOption(WrittenItem);
export const readItemDraft = ({
  amount,
  currency,
  pictures,
  shopUrl,
  ...draft
}: ItemDraft) =>
  decodeItem({
    ...draft,
    price: amount === null ? null : { currency, from: amount, to: amount },
    shopUrl: lines(shopUrl)[0] ?? null,
    pictures: pictures.map(({ id }) => id),
  });

/** Whether what is typed for an address is one, or nothing. */
export const isAddressOrNothing = (typed: string) =>
  Option.isSome(
    readItemDraft({
      ...itemDraft(undefined, "EUR"),
      name: "x",
      shopUrl: typed,
    }),
  );

/** The currencies that merch is mostly sold in. */
export const Currencies = [
  ...["EUR", "JPY", "USD", "GBP", "CHF", "CAD", "AUD", "KRW", "CNY"],
  ...["TWD", "HKD", "SGD", "THB", "IDR", "PHP", "MYR", "BRL", "MXN"],
  ...["PLN", "SEK", "NOK", "DKK", "CZK", "HUF"],
] as const;
