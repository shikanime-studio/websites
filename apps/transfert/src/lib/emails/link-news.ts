import type { HolderTold, ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type {
  AtHandle,
  EmailOutcome,
} from "@shikanime-studio/transfert-sdk/recipients";
import type { Stores } from "../stores";
import type { OpenedTransfer } from "../transfer-store";
import type { LinkSender } from "./link-email";
import { Newsroom } from "@shikanime-studio/accounts-sdk/newsroom";
import { Outgoing } from "@shikanime-studio/email";
import { Effect, Option, Schema } from "effect";
import { sentNews } from "../news";

/** A link that someone is told of in the bell of every app, by their handle. */

/** Nothing got to who has the handle, and asking again may help. */
class NotTold extends Schema.TaggedError<NotTold>()("NotTold", {
  outcome: Schema.Literals(["muted", "nobody"] satisfies HolderTold[]),
}) {}

const outcomeOf = {
  muted: "refused",
  nobody: "nobody",
} as const satisfies Record<NotTold["outcome"], EmailOutcome>;

export interface LinkNews {
  readonly sender: LinkSender;
  readonly link: OpenedTransfer;
  /** How many people someone may send links to in a day. */
  readonly most: number;
}

const newsOf = ({ sender, link: { transfer, files } }: LinkNews): ToldNews =>
  sentNews(transfer.id, sender.name, {
    about: transfer.title ?? files[0]?.filename ?? transfer.id,
    isLocked: transfer.passwordHash !== null,
  });

/**
 * Tells who has a handle of a link, once, and says how it went. Their email
 * address stays in Accounts: nobody here learns it. It never fails.
 */
export const tellHandle = Effect.fn("tellHandle")(
  function* (db: Stores["db"], news: LinkNews, to: AtHandle) {
    const newsroom = yield* Effect.serviceOption(Newsroom);
    if (Option.isNone(newsroom)) return "unavailable" as const;
    yield* Outgoing.once(
      db,
      {
        key: `link/${news.link.transfer.id}/${to}`,
        person: news.sender.person,
        most: news.most,
      },
      newsroom.value
        .tellHolder(to.slice(1), newsOf(news))
        .pipe(
          Effect.flatMap((outcome) =>
            outcome === "told" ? Effect.void : new NotTold({ outcome }),
          ),
        ),
    );
    return "sent" as const;
  },
  Effect.catchTags({
    AlreadySent: () => Effect.succeed("sent" as const),
    TooMany: () => Effect.succeed("tooMany" as const),
    NotTold: ({ outcome }) => Effect.succeed(outcomeOf[outcome]),
    AppAway: () => Effect.succeed("unavailable" as const),
    Unknown: () => Effect.succeed("unavailable" as const),
  }),
);
