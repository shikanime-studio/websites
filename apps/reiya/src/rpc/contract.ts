import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { ConventionSlug, Day } from "../lib/conventions";
import { Price } from "../lib/price";

export const ImageRef = Schema.Struct({
  src: Schema.String,
  width: Schema.Number,
  height: Schema.Number,
});

const CardStatus = Schema.Literals(["OPEN", "CLOSED", "WAITLIST"]);

export const CardData = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  status: CardStatus,
  href: Schema.String,
  images: Schema.Array(ImageRef),
  artist: Schema.Struct({
    name: Schema.String,
    /** Why there is no name, for the page to say in the reader's language. */
    nameless: Schema.optional(
      Schema.Literals(["online", "original", "series", "unknown"]),
    ),
    avatar: ImageRef,
    verified: Schema.optional(Schema.Boolean),
    level: Schema.optional(Schema.Number),
  }),
  rating: Schema.Number,
  reviewCount: Schema.Number,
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
  slug: ConventionSlug,
  name: Schema.String,
  description: Schema.String,
  /** Null until they are known. Both days are open. */
  days: Schema.NullOr(Schema.Struct({ from: Day, to: Day })),
  /** Null when it is online. */
  place: Schema.NullOr(Schema.String),
  timezone: Schema.NullOr(Schema.String),
  point: Schema.NullOr(
    Schema.Struct({ lat: Schema.Number, lng: Schema.Number }),
  ),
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

export type Card = (typeof CardData)["Type"];
export type CardList = readonly Card[];
/** No name is longer. */
export const LONGEST_WORDS = 200;
/** What someone looks for. */
const SearchWords = Schema.NonEmptyString.check(
  Schema.isMaxLength(LONGEST_WORDS),
);

export const group = RpcGroup.make(
  Rpc.make("getCategories", { success: Schema.Array(Category) }),
  Rpc.make("getMerchs", { success: Schema.Array(CardData) }),
  Rpc.make("getArtists", { success: Schema.Array(CardData) }),
  Rpc.make("getEvents", { success: Schema.Array(CardData) }),
  /** Null when there is none with this name. */
  Rpc.make("getConvention", {
    payload: Schema.Struct({ slug: ConventionSlug }),
    success: Schema.NullOr(Convention),
  }),
  /** The best known ones. The others are found by name. */
  Rpc.make("getCharacters", { success: Schema.Array(CardData) }),
  Rpc.make("findCharacters", {
    payload: Schema.Struct({ words: SearchWords }),
    success: Schema.Array(CardData),
  }),
  Rpc.make("getShowcases", { success: Schema.Array(CardData) }),
);
