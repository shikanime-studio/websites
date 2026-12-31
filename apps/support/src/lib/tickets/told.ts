import type { NewsWords, ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { HelperType } from "@shikanime-studio/support-sdk/contract";
import type { MessageKey } from "../../i18n/messages";
import { Newsroom, newsWords } from "@shikanime-studio/accounts-sdk/newsroom";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { Effect } from "effect";
import { wordIn } from "../../i18n/messages";
import { helpers } from "./helpers";

const spaces = /\s+/g;

const said = (
  key: MessageKey,
  { app, message }: { app: SiteName; message: string },
): NewsWords =>
  newsWords((language) => ({
    title: wordIn(language, key).replace("{app}", subjectOf(app)),
    body: message.replace(spaces, " "),
  }));

/** Something in the bell, that takes the place of the last about the same. */
const tell = Effect.fnUntraced(function* (
  to: readonly string[],
  news: Omit<ToldNews, "replaces">,
) {
  yield* (yield* Newsroom).tell(to, { ...news, replaces: true });
});

/** What is done stays done, whether they hear of it or not. */
const quietly = <A, E, R>(telling: Effect.Effect<A, E, R>) =>
  telling.pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning("Nobody was told of a ticket", cause),
    ),
    Effect.asVoid,
  );

interface About {
  readonly id: string;
  readonly app: SiteName;
  readonly message: string;
}

/**
 * Says to each helper that someone opened a ticket. One line of the bell stands
 * for all of them, so that many do not push out other news.
 */
export const tellOfTicket = (about: Omit<About, "id">) =>
  quietly(
    Effect.gen(function* () {
      const to = (yield* helpers).map(({ id }) => id);
      yield* tell(to, {
        words: said("told.new", about),
        path: "/inbox",
        key: "tickets",
      });
    }),
  );

/** Says to who looks after a ticket that more came, or to all if nobody does. */
export const tellHelpers = (about: About, helper: HelperType | null) =>
  quietly(
    Effect.gen(function* () {
      const to = helper === null ? yield* helpers : [helper];
      yield* tell(
        to.map(({ id }) => id),
        {
          words: said("told.more", about),
          path: `/inbox/${about.id}`,
          key: `ticket/${about.id}`,
        },
      );
    }),
  );

/** Says to someone that a ticket was given to them. */
export const tellOfAssigned = (about: About, helper: string) =>
  quietly(
    tell([helper], {
      words: said("told.assigned", about),
      path: `/inbox/${about.id}`,
      key: `ticket/${about.id}`,
    }),
  );

/** Says to who wrote a ticket that it is answered. */
export const tellWriter = (about: About, writer: string) =>
  quietly(
    tell([writer], {
      words: said("told.answered", about),
      path: `/tickets/${about.id}`,
      key: `answer/${about.id}`,
    }),
  );
