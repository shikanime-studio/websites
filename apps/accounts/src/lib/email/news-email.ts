import type { NewsApp } from "@shikanime-studio/app/news";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { MessageKey } from "../../i18n/messages";
import type { Arrived, Db } from "../news";
import type { Unsubscribing } from "./unsubscribe-link";
import { oneTapApps } from "@shikanime-studio/app/one-tap";
import { Email, Letter, Mailer, Outgoing } from "@shikanime-studio/email";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { Array, Clock, Effect, Schema } from "effect";
import { wordIn } from "../../i18n/messages";
import { users, userSettings } from "../../schema";

/** How many emails someone gets in 24 hours. The rest is in the bell. */
export const mostEmails = 20;

const toAddress = Schema.decodeUnknownEffect(Email.Address);

/** Who the emails are from. Answers go where the studio reads its mail. */
const from = {
  name: "Shikanime Studio",
  email: Schema.decodeUnknownSync(Email.Address)("news@shikanime.studio"),
};

export interface Links {
  /** Where Accounts is. */
  readonly site: string;
  readonly unsubscribing: Unsubscribing;
}

const letterOf = (
  app: NewsApp,
  { id, words }: Arrived,
  language: Language,
  site: string,
  unsubscribe: string,
): Letter.Letter => {
  const say = (key: MessageKey) =>
    wordIn(language, key).replace("{app}", oneTapApps[app]);
  const { title, body } = words[language];
  return {
    language,
    app: oneTapApps[app],
    title,
    paragraphs: [body],
    action: { label: say("newsEmail.open"), url: `${site}/news/${id}` },
    notes: [
      { text: say("newsEmail.why") },
      { text: say("newsEmail.choose"), url: `${site}/preferences` },
      { text: say("newsEmail.stop"), url: unsubscribe },
    ],
  };
};

/** Those of these people who asked for emails, at an address that is theirs. */
const readers = (db: Db, people: readonly string[]) =>
  Effect.forEach(
    // D1 takes 100 values in a statement.
    Array.chunksOf(people, 90),
    (some) =>
      Effect.tryPromise(() =>
        db
          .select({
            id: users.id,
            email: users.email,
            language: userSettings.emailNewsLanguage,
          })
          .from(users)
          .innerJoin(userSettings, eq(userSettings.userId, users.id))
          .where(
            and(
              inArray(users.id, some),
              isNotNull(userSettings.emailNewsSince),
              eq(users.emailVerified, true),
            ),
          ),
      ),
  ).pipe(Effect.map(Array.flatten));

/**
 * Sends people what `app` told them, when they asked for emails. The same news
 * goes once a day at most, however often it is told again. It never fails: the
 * news is in the bell anyway.
 */
export const emailNews = Effect.fnUntraced(
  function* (
    db: Db,
    app: NewsApp,
    arrived: readonly Arrived[],
    { site, unsubscribing }: Links,
  ) {
    const news = new Map(arrived.map((one) => [one.userId, one]));
    if (news.size === 0) return;
    const mailer = yield* Mailer.Mailer;
    const day = new Date(yield* Clock.currentTimeMillis)
      .toISOString()
      .slice(0, 10);
    yield* Effect.forEach(
      yield* readers(db, [...news.keys()]),
      ({ id: person, email, language }) =>
        Effect.gen(function* () {
          const one = news.get(person);
          if (!one) return;
          const to = yield* toAddress(email);
          const unsubscribe = `${site}/unsubscribe/${unsubscribing.tokenOf(person)}`;
          const letter = letterOf(
            app,
            one,
            language ?? "en",
            site,
            unsubscribe,
          );
          yield* Outgoing.once(
            db,
            { key: `news/${one.id}/${day}`, person, most: mostEmails },
            mailer.send({
              to,
              from,
              subject: `${letter.app}: ${letter.title}`,
              ...Letter.make(letter),
              unsubscribe,
            }),
          );
        }).pipe(
          Effect.catchTag(["AlreadySent", "TooMany"], () => Effect.void),
          Effect.catchCause((cause) =>
            Effect.logWarning("Someone got no email", cause),
          ),
        ),
      { concurrency: 5, discard: true },
    );
  },
  Effect.catchCause((cause) => Effect.logWarning("No email was sent", cause)),
);
