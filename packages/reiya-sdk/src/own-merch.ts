import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { ConventionSlug, WebAddress } from "./conventions";
import { Price } from "./price";

/** What artists do with their own merch, and what looks after all of it. */

/** The longest that texts are, and the most of what has several. */
export const longest = {
  name: 80,
  about: 1000,
  url: 2000,
  reason: 500,
  links: 6,
  pictures: 6,
  conventions: 50,
  /** Of a picture as text, which is a third longer than its file. */
  picture: 800_000,
} as const;

const Id = Schema.NonEmptyString.check(Schema.isMaxLength(100));
const Name = Schema.Trim.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(longest.name),
);
const About = Schema.Trim.check(Schema.isMaxLength(longest.about));

/** A name in front of the site makes one pass for another. */
const isOfSite = (url: string): boolean => {
  if (!URL.canParse(url)) return false;
  const { hostname, password, username } = new URL(url);
  return hostname.includes(".") && `${username}${password}` === "";
};

/** Somewhere that an artist sells or shows what they make. */
export const ShopUrl = WebAddress.check(
  Schema.isMaxLength(longest.url),
  Schema.makeFilter((url) => isOfSite(url) || "Expected the page of a site"),
);

/** What an artist writes of themselves. */
export const WrittenArtist = Schema.Struct({
  name: Name,
  /** Empty for nothing. */
  about: About,
  links: Schema.Array(ShopUrl).check(Schema.isMaxLength(longest.links)),
  /** Where they have a booth. */
  conventions: Schema.Array(ConventionSlug).check(
    Schema.isMaxLength(longest.conventions),
  ),
});
export type WrittenArtistType = (typeof WrittenArtist)["Type"];

const Availability = Schema.Literals(["available", "unavailable"]);

/** What an artist writes of a piece. */
export const WrittenItem = Schema.Struct({
  name: Name,
  about: About,
  category: Schema.NullOr(Id),
  price: Schema.NullOr(Price),
  /** Where it is sold. */
  shopUrl: Schema.NullOr(ShopUrl),
  availability: Availability,
  /** The ids of pictures they added, in their order. */
  pictures: Schema.Array(Id).check(Schema.isMaxLength(longest.pictures)),
});
export type WrittenItemType = (typeof WrittenItem)["Type"];

/** A picture that is kept here. */
export const KeptPicture = Schema.Struct({
  id: Id,
  src: Schema.String,
  width: Schema.Int,
  height: Schema.Int,
});
export type KeptPictureType = (typeof KeptPicture)["Type"];

/** One of their pieces. */
export const OwnItem = Schema.Struct({
  ...WrittenItem.fields,
  id: Id,
  pictures: Schema.Array(KeptPicture),
  /** Whether others see it, or the studio took it down. */
  state: Schema.Literals(["shown", "takenDown"]),
});
export type OwnItemType = (typeof OwnItem)["Type"];

/** All that someone has in Reiya as an artist. */
export const OwnMerch = Schema.Struct({
  /** Null until they wrote who they are. */
  artist: Schema.NullOr(Schema.Struct({ ...WrittenArtist.fields, id: Id })),
  items: Schema.Array(OwnItem),
  /** The conventions to come, of which they choose theirs. */
  conventions: Schema.Array(
    Schema.Struct({ slug: ConventionSlug, name: Schema.String }),
  ),
});
export type OwnMerchType = (typeof OwnMerch)["Type"];

/** A piece that someone reported, or that was taken down. */
export const ReportedItem = Schema.Struct({
  id: Id,
  name: Schema.String,
  artist: Schema.NullOr(Schema.String),
  state: OwnItem.fields.state,
  /** What people said, the latest first. */
  reasons: Schema.Array(Schema.String),
});
export type ReportedItemType = (typeof ReportedItem)["Type"];

/** They did not write yet who they are. */
export class NoArtist extends Schema.TaggedError<NoArtist>()("NoArtist", {}) {}

/** The piece is gone, or it is not theirs. */
export class NoItem extends Schema.TaggedError<NoItem>()("NoItem", {}) {}

/** They have as many pieces as one artist can. */
export class TooManyItems extends Schema.TaggedError<TooManyItems>()(
  "TooManyItems",
  { most: Schema.Int },
) {}

/** There is no room for another picture, theirs or anyone's. */
export class NoRoom extends Schema.TaggedError<NoRoom>()("NoRoom", {}) {}

/** A picture was not kept long enough to be used, or it is not theirs. */
export class NoPicture extends Schema.TaggedError<NoPicture>()(
  "NoPicture",
  {},
) {}

/** Only who looks after the studio may do this. */
export class NotAnAdmin extends Schema.TaggedError<NotAnAdmin>()(
  "NotAnAdmin",
  {},
) {}

/** Accounts did not say who looks after the studio. */
export class RoleUnknown extends Schema.TaggedError<RoleUnknown>()(
  "RoleUnknown",
  {},
) {}

const adminsOnly = Schema.Union([NotAnAdmin, RoleUnknown]);

/** A JPEG as text: its first bytes are always the same. */
const Jpeg = Schema.String.check(
  Schema.isMaxLength(longest.picture),
  Schema.isPattern(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/),
);
const Length = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 8192 }),
);

/** Everything here is for who is signed in. */
export class OwnMerchRpcs extends RpcGroup.make(
  Rpc.make("getOwnMerch", { success: OwnMerch }),
  Rpc.make("saveArtist", { payload: WrittenArtist }),
  /** Kept for a day, unless a piece takes it. */
  Rpc.make("addPicture", {
    payload: { jpeg: Jpeg, width: Length, height: Length },
    success: KeptPicture,
    error: NoRoom,
  }),
  /** A new piece has no id yet. */
  Rpc.make("saveItem", {
    payload: { id: Schema.NullOr(Id), ...WrittenItem.fields },
    error: Schema.Union([NoArtist, NoItem, NoPicture, TooManyItems]),
  }),
  Rpc.make("removeItem", { payload: { id: Id }, error: NoItem }),
  /** Again changes what they said before. */
  Rpc.make("reportItem", {
    payload: {
      id: Id,
      reason: Schema.Trim.check(
        Schema.isNonEmpty(),
        Schema.isMaxLength(longest.reason),
      ),
    },
    error: NoItem,
  }),
  Rpc.make("getReported", {
    success: Schema.Array(ReportedItem),
    error: adminsOnly,
  }),
  /** Shows a piece or takes it down, and the reports of it are settled. */
  Rpc.make("settleReports", {
    payload: { id: Id, state: OwnItem.fields.state },
    error: Schema.Union([...adminsOnly.members, NoItem]),
  }),
).middleware(SignedIn) {}
