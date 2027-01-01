import type { SiteName } from "@shikanime-studio/sdk/site";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { Context, Schema, Struct } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { HandleSchema } from "./handle";

/**
 * The apps that have something to tell, and the word for what it is about.
 * The settings have a switch for each.
 */
export const newsApps = {
  sorties: "news.sorties",
  transfert: "news.transfert",
} as const satisfies Partial<Record<SiteName, string>>;

export const NewsAppSchema = Schema.Literals(Struct.keys(newsApps));
export type NewsApp = (typeof NewsAppSchema)["Type"];

/** Where Accounts answers the calls below. */
export const newsPath = "/rpc/news";

/** How many people one call can tell, which fits in one question to D1. */
export const mostPeople = 50;

const text = (most: number) =>
  Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(most));

/** How long each part may be. */
export const longest = { title: 120, body: 400 } as const;

const Said = Schema.Struct({
  title: text(longest.title),
  body: text(longest.body),
});

/** In every language, as only the reader's page knows which one is theirs. */
export const NewsWordsSchema = Schema.Struct({ en: Said, fr: Said, ja: Said });
export type NewsWords = (typeof NewsWordsSchema)["Type"];

/** A page of the app that tells it, and never one of another site. */
const Path = Schema.String.check(
  Schema.isMaxLength(500),
  Schema.isPattern(/^\/(?![/\\])[^\s\\]*$/),
);

const ToldNewsSchema = Schema.Struct({
  words: NewsWordsSchema,
  /** The page it is about. */
  path: Path,
  /** What it is about, such as `date/12`. An app says it once for each. */
  key: text(200),
  /**
   * Whether it takes the place of what was told before with the same key, and
   * is new again. Otherwise it is left out.
   */
  replaces: Schema.Boolean,
});
export type ToldNews = (typeof ToldNewsSchema)["Type"];

export const NewsItemSchema = Schema.Struct({
  id: Schema.NonEmptyString,
  app: NewsAppSchema,
  words: NewsWordsSchema,
  path: Path,
  /** In milliseconds. */
  toldAt: Schema.Number,
  state: Schema.Literals(["new", "read"]),
});
export type NewsItem = (typeof NewsItemSchema)["Type"];

export const NewsSchema = Schema.Struct({
  /** Whose news it is: Accounts may know someone else than the app does. */
  email: Schema.String,
  /** The newest first. */
  items: Schema.Array(NewsItemSchema),
  /** The apps that they do not want to hear from. */
  muted: Schema.Array(NewsAppSchema),
});
export type News = (typeof NewsSchema)["Type"];

export const ReadNewsSchema = Schema.Struct({
  ids: Schema.Array(Schema.NonEmptyString).check(Schema.isMaxLength(50)),
});

/** Whether someone wants to hear from an app. */
export const NewsSwitchSchema = Schema.Literals(["on", "muted"]);
export type NewsSwitch = (typeof NewsSwitchSchema)["Type"];

export const SwitchNewsSchema = Schema.Struct({
  app: NewsAppSchema,
  state: NewsSwitchSchema,
});

/** What became of news for who has a handle. */
export const HolderTold = Schema.Literals([
  /** It is in their bell, now or since an earlier time. */
  "told",
  /** They do not want to hear from the app. */
  "muted",
  /** Nobody has the handle. */
  "nobody",
]);
export type HolderTold = (typeof HolderTold)["Type"];

/** The app that sent a call, in what answers one behind `FromApp`. */
export class CallingApp extends Context.Service<CallingApp, NewsApp>()(
  "@shikanime-studio/accounts-sdk/CallingApp",
) {}

export class NotAnApp extends Schema.TaggedError<NotAnApp>()("NotAnApp", {}) {}

/** Refuses a call that brings no token of an app that has news to tell. */
export class FromApp extends RpcMiddleware.Service<
  FromApp,
  { provides: CallingApp }
>()("@shikanime-studio/accounts-sdk/FromApp", { error: NotAnApp }) {}

/** What Accounts does with the news of every app. */
export class NewsRpcs extends RpcGroup.make(
  Rpc.make("getNews", { success: NewsSchema }),
  Rpc.make("readNews", {
    payload: ReadNewsSchema,
    success: Schema.Void,
  }),
  Rpc.make("switchNews", {
    payload: SwitchNewsSchema,
    success: Schema.Void,
  }),
)
  .middleware(SignedIn)
  .add(
    Rpc.make("tellNews", {
      payload: Schema.Struct({
        /** Their ids in Accounts. Who does not use the app is not told. */
        to: Schema.Array(Schema.NonEmptyString).check(
          Schema.isMaxLength(mostPeople),
        ),
        ...ToldNewsSchema.fields,
      }),
      success: Schema.Void,
    }).middleware(FromApp),
    /**
     * Tells who has a handle something that another person sends them. They
     * hear of it even if they never used the app, unless they muted it.
     */
    Rpc.make("tellHolder", {
      payload: Schema.Struct({
        handle: HandleSchema,
        ...ToldNewsSchema.fields,
      }),
      success: HolderTold,
    }).middleware(FromApp),
  ) {}
