import { HandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { SortieLineSchema } from "@shikanime-studio/sorties-sdk/about";
import { Schema, SchemaTransformation } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** The longest a link, its name and what someone says of themselves can be. */
export const longest = { url: 2000, name: 80, about: 160 } as const;

const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i;

const isWebAddress = (text: string): boolean => {
  if (!URL.canParse(text)) return false;
  const { protocol, hostname, username, password } = new URL(text);
  return (
    (protocol === "https:" || protocol === "http:") &&
    // A name in front of the site makes one pass for another.
    `${username}${password}` === "" &&
    (hostname.includes(".") || hostname === "localhost")
  );
};

/** An address on the web, as people type it: `github.com/shikanime` is one. */
export const LinkUrl = Schema.Trim.pipe(
  Schema.decode(
    SchemaTransformation.transform({
      decode: (text: string) =>
        text === "" || hasScheme.test(text) ? text : `https://${text}`,
      encode: (text: string) => text,
    }),
  ),
).check(
  Schema.isMaxLength(longest.url),
  Schema.makeFilter(
    (text) => isWebAddress(text) || "Expected an address on the web",
  ),
);

export const LinkId = Schema.NonEmptyString;

/** A link on someone's page. */
export const PageLink = Schema.Struct({
  id: LinkId,
  name: Schema.String,
  url: Schema.String,
  /** What Sorties says of it, when it opens a sortie. */
  sortie: Schema.NullOr(
    Schema.Struct({
      startsLocal: SortieLineSchema.fields.startsLocal,
      /** Only who made the page still sees one that is over. */
      state: Schema.Literals(["coming", "over"]),
    }),
  ),
});
export type PageLinkType = (typeof PageLink)["Type"];

/** The page of who is signed in. */
export const OwnPage = Schema.Struct({
  /** Where others find it. Null until they choose one in Accounts. */
  handle: Schema.NullOr(Schema.String),
  /** Empty while they wrote nothing. */
  about: Schema.String,
  links: Schema.Array(PageLink),
});
export type OwnPageType = (typeof OwnPage)["Type"];

/** Someone's page, for everyone who has its address. */
export const PublicPage = Schema.Struct({
  handle: Schema.String,
  name: Schema.String,
  picture: Schema.NullOr(Schema.String),
  about: Schema.String,
  links: Schema.Array(PageLink),
});
export type PublicPageType = (typeof PublicPage)["Type"];

/** The page has this address already. */
export class AlreadyThere extends Schema.TaggedError<AlreadyThere>()(
  "AlreadyThere",
  {},
) {}

/** There is no room for another link. */
export class PageFull extends Schema.TaggedError<PageFull>()("PageFull", {
  most: Schema.Int,
}) {}

/** The link is gone, or it is not one of theirs. */
export class NoLink extends Schema.TaggedError<NoLink>()("NoLink", {}) {}

/** Sorties knows no sortie with this link. */
export class NoSortie extends Schema.TaggedError<NoSortie>()("NoSortie", {}) {}

/** Sorties did not say what its link opens. */
export class SortiesAway extends Schema.TaggedError<SortiesAway>()(
  "SortiesAway",
  {},
) {}

/** What someone writes of a link. A sortie brings a name of its own. */
export const WrittenLink = Schema.Struct({
  url: LinkUrl,
  /** Empty for the name of the site. */
  name: Schema.Trim.check(Schema.isMaxLength(longest.name)),
});
export type WrittenLinkType = (typeof WrittenLink)["Type"];

const unfit = [AlreadyThere, NoSortie, SortiesAway] as const;

/** What the pages of Links ask its server. */
export class LinksRpcs extends RpcGroup.make(
  Rpc.make("getOwnPage", { success: OwnPage }),
  Rpc.make("setAbout", {
    payload: {
      about: Schema.Trim.check(Schema.isMaxLength(longest.about)),
    },
  }),
  /** Below the others. */
  Rpc.make("addLink", {
    payload: WrittenLink,
    error: Schema.Union([...unfit, PageFull]),
  }),
  Rpc.make("changeLink", {
    payload: { id: LinkId, ...WrittenLink.fields },
    error: Schema.Union([...unfit, NoLink]),
  }),
  /** Past the one before it, or the one after. */
  Rpc.make("moveLink", {
    payload: { id: LinkId, way: Schema.Literals(["up", "down"]) },
    error: NoLink,
  }),
  Rpc.make("removeLink", { payload: { id: LinkId }, error: NoLink }),
)
  .middleware(SignedIn)
  .add(
    /** Null while nobody has a page there. */
    Rpc.make("getPage", {
      payload: { handle: HandleSchema },
      success: Schema.NullOr(PublicPage),
    }),
  ) {}
