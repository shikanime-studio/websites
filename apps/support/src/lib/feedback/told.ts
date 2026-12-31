import type { ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { Written } from "./feedback";
import { Newsroom, newsWords } from "@shikanime-studio/accounts-sdk/newsroom";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { Effect } from "effect";
import { wordIn } from "../../i18n/messages";

/** Where who looks after the studio reads it. */
export const inboxPage = "/inbox";

const spaces = /\s+/g;

/**
 * One line of the bell stands for all feedback, with the last, so that much of
 * it does not push out other news.
 */
export const newsOf = ({ app, message }: Written): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, "feedback.told").replace("{app}", subjectOf(app)),
    body: message.replace(spaces, " "),
  })),
  path: inboxPage,
  key: "feedback",
  replaces: true,
});

/** Says to each admin that someone wrote. It is kept, whether they hear or not. */
export const tellAdmins = Effect.fn("tellAdmins")(
  function* (written: Written) {
    const admins = yield* (yield* Roles).admins;
    yield* (yield* Newsroom).tell(admins, newsOf(written));
  },
  Effect.catchCause((cause) =>
    Effect.logWarning("No admin was told of feedback", cause),
  ),
);
