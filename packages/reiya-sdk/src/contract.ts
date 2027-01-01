import { SignedIn } from "@shikanime-studio/sdk/session";
import { SortieLineSchema } from "@shikanime-studio/sorties-sdk/about";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import * as Conventions from "./conventions";

const Amount = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

/** What something costs, in the currency its maker asks for. */
export const Price = Schema.Struct({
  /**
   * "JPY". Any code goes: which ones a browser has a sign for depends on its
   * age, and the others are written as they are.
   */
  currency: Schema.String.check(Schema.isPattern(/^[A-Z]{3}$/)),
  from: Amount,
  /** The same as `from` when there is one price. */
  to: Amount,
}).check(
  Schema.makeFilter(
    ({ from, to }) => from <= to || "Expected the lowest price first",
  ),
);
export type PriceType = (typeof Price)["Type"];

/** Nobody allowed Reiya to see their sorties, or it was taken back. */
export class NotConnected extends Schema.TaggedError<NotConnected>()(
  "NotConnected",
  {},
) {}

/** Sorties did not answer, or not in a way that makes sense. */
export class SortiesAway extends Schema.TaggedError<SortiesAway>()(
  "SortiesAway",
  { cause: Schema.Defect() },
) {}

export const ImageRef = Schema.Struct({
  src: Schema.String,
  width: Schema.Number,
  height: Schema.Number,
});

/** A kind of merch, or the work that it is from. */
const Named = Schema.Struct({ id: Schema.String, name: Schema.String });

/** When and where a convention is, in a list of them. */
export const ConventionOutline = Schema.Struct({
  ...Struct.pick(Conventions.Convention.fields, [
    "slug",
    "name",
    "days",
    "place",
  ]),
});
export type ConventionOutlineType = (typeof ConventionOutline)["Type"];

const CardStatus = Schema.Literals(["OPEN", "CLOSED", "WAITLIST"]);

export const CardData = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  /** Left out for what is only known about, such as a character. */
  status: Schema.optional(CardStatus),
  href: Schema.String,
  images: Schema.Array(ImageRef),
  artist: Schema.Struct({
    name: Schema.String,
    /** Why there is no name, for the page to say in the reader's language. */
    nameless: Schema.optional(
      Schema.Literals(["online", "original", "series", "unknown"]),
    ),
    avatar: ImageRef,
    /** Their page, for who has one. */
    href: Schema.optional(Schema.String),
  }),
  /** What kind of merch it is. */
  category: Schema.optional(Named),
  /** The works it is from. */
  series: Schema.optional(Schema.Array(Named)),
  /** The conventions to come where its maker has a booth, soonest first. */
  conventions: Schema.optional(Schema.Array(ConventionOutline)),
  /** Left out when it is not known. */
  price: Schema.optional(Price),
  /** When an event starts, as an ISO date. */
  startsAt: Schema.optional(Schema.String),
  /** What it is, in the words of whoever knows it. */
  about: Schema.optional(Schema.String),
  /** Where what is said of it comes from, when that is not Reiya. */
  source: Schema.optional(
    Schema.Struct({
      name: Schema.String,
      url: Schema.String,
      licenseName: Schema.String,
      licenseUrl: Schema.String,
    }),
  ),
});

export const Category = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.NullOr(Schema.String),
});

/** A convention, with who has a booth there and what they make. */
export const Convention = Schema.Struct({
  ...Conventions.Convention.fields,
  description: Schema.String,
  website: Schema.NullOr(Schema.String),
  booths: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      avatar: ImageRef,
      itemCount: Schema.Number,
    }),
  ),
  merch: Schema.Array(CardData),
});
export type ConventionType = (typeof Convention)["Type"];

/** A piece of merch, with what else its maker makes. */
export const Item = Schema.Struct({
  card: CardData,
  description: Schema.NullOr(Schema.String),
  more: Schema.Array(CardData),
});
export type ItemType = (typeof Item)["Type"];

/** An artist or a circle, with what they make and where they sell it. */
export const Artist = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  description: Schema.NullOr(Schema.String),
  avatar: Schema.NullOr(ImageRef),
  cover: Schema.NullOr(ImageRef),
  /** Their pages elsewhere, such as a shop. */
  links: Schema.Array(Schema.String),
  conventions: Schema.Array(ConventionOutline),
  merch: Schema.Array(CardData),
});
export type ArtistType = (typeof Artist)["Type"];

/** What tells a thing from the others of its kind. */
export const ThingId = Schema.NonEmptyString.check(Schema.isMaxLength(100));

export type Card = (typeof CardData)["Type"];
export type CardList = readonly Card[];
/** No name is longer. */
export const LONGEST_WORDS = 200;
/** What someone looks for. */
const SearchWords = Schema.NonEmptyString.check(
  Schema.isMaxLength(LONGEST_WORDS),
);

/** What the pages of Reiya ask its server. It is public. */
export class ReiyaRpcs extends RpcGroup.make(
  Rpc.make("getCategories", { success: Schema.Array(Category) }),
  Rpc.make("getMerchs", { success: Schema.Array(CardData) }),
  Rpc.make("getArtists", { success: Schema.Array(CardData) }),
  Rpc.make("getEvents", { success: Schema.Array(CardData) }),
  /** Null when there is none with this name. */
  Rpc.make("getConvention", {
    payload: Schema.Struct({ slug: Conventions.ConventionSlug }),
    success: Schema.NullOr(Convention),
  }),
  /** Null when there is none with this id. */
  Rpc.make("getItem", {
    payload: Schema.Struct({ id: ThingId }),
    success: Schema.NullOr(Item),
  }),
  Rpc.make("getArtist", {
    payload: Schema.Struct({ id: ThingId }),
    success: Schema.NullOr(Artist),
  }),
  /** Whether who asks lets Reiya see their sorties. */
  Rpc.make("maySeeSorties", { error: NotConnected }).middleware(SignedIn),
  /** The sorties to a convention that who asks is on. */
  Rpc.make("getMySorties", {
    payload: Schema.Struct({ slug: Conventions.ConventionSlug }),
    success: Schema.Array(SortieLineSchema),
    error: Schema.Union([NotConnected, SortiesAway]),
  }).middleware(SignedIn),
  /** The best known ones. The others are found by name. */
  Rpc.make("getCharacters", { success: Schema.Array(CardData) }),
  Rpc.make("findCharacters", {
    payload: Schema.Struct({ words: SearchWords }),
    success: Schema.Array(CardData),
  }),
) {}
