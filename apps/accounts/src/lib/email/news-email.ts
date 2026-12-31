import type { EmailNewsChoice } from "@shikanime-studio/accounts-sdk/email-news";
import type { TellingApp } from "@shikanime-studio/accounts-sdk/news";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { MessageKey } from "../../i18n/messages";
import type { Arrived } from "../news";
import type { EmailPolicy } from "../policy";
import type { Unsubscribing } from "./unsubscribe-link";
import {
  AddressRefused,
  EmailUnavailable,
} from "@shikanime-studio/accounts-sdk/email-news";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { Email, Letter, Mailer, Outgoing } from "@shikanime-studio/email";
import { Database } from "@shikanime-studio/platform";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { Array, Clock, Effect, Schema } from "effect";
import { wordIn } from "../../i18n/messages";
import { users, userSettings } from "../../schema";
import { readEmailNews, setEmailNews } from "./choice";

const toAddress = Schema.decodeUnknownEffect(Email.Address);

/** Who the emails are from. Answers go where the studio reads its mail. */
const from = {
  name: "Shikanime Studio",
  email: Schema.decodeUnknownSync(Email.Address)("news@shikanime.studio"),
};

/** What an email has links to, and how many go out. */
export interface EmailOptions extends EmailPolicy {
  /** Where Accounts is. */
  readonly site: string;
  readonly unsubscribing: Unsubscribing;
}

const notesOf = (
  say: (key: MessageKey) => string,
  site: string,
  unsubscribe: string,
): Letter.Note[] => [
  { text: say("newsEmail.why") },
  {
    text: say("newsEmail.choose"),
    url: `${site}/preferences?section=notifications`,
  },
  { text: say("newsEmail.stop"), url: unsubscribe },
];

const unsubscribeAt = ({ site, unsubscribing }: EmailOptions, person: string) =>
  `${site}/unsubscribe/${unsubscribing.tokenOf(person)}`;

const letterOf = (
  app: TellingApp,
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
    notes: notesOf(say, site, unsubscribe),
  };
};

interface Reader {
  readonly id: string;
  readonly email: string;
  readonly language: Language | null;
}

/** Those of these people who asked for emails, at an address that is theirs. */
const readers = (db: Database.Db, people: readonly string[]) =>
  Effect.forEach(Database.partsOf(people), (some) =>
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

interface Telling {
  readonly app: TellingApp;
  readonly day: string;
  readonly options: EmailOptions;
}

/** Emails one person what they were told, unless it went out or is too much. */
const emailTo = Effect.fnUntraced(
  function* (
    db: Database.Db,
    { id: person, email, language }: Reader,
    one: Arrived,
    { app, day, options }: Telling,
  ) {
    const mailer = yield* Mailer.Mailer;
    const to = yield* toAddress(email);
    const unsubscribe = unsubscribeAt(options, person);
    const letter = letterOf(
      app,
      one,
      language ?? "en",
      options.site,
      unsubscribe,
    );
    yield* Outgoing.once(
      db,
      { key: `news/${one.id}/${day}`, person, most: options.mostEmails },
      mailer.send({
        to,
        from,
        subject: `${letter.app}: ${letter.title}`,
        ...Letter.make(letter),
        unsubscribe,
      }),
    );
  },
  Effect.catchTag(["AlreadySent", "TooMany"], () => Effect.void),
  Effect.catchCause((cause) =>
    Effect.logWarning("Someone got no email", cause),
  ),
);

const today = Clock.currentTimeMillis.pipe(
  Effect.map((now) => new Date(now).toISOString().slice(0, 10)),
);

/**
 * Sends people what `app` told them, when they asked for emails. The same news
 * goes once a day at most, however often it is told again. It never fails: the
 * news is in the bell anyway.
 */
export const emailNews = Effect.fnUntraced(
  function* (
    db: Database.Db,
    app: TellingApp,
    arrived: readonly Arrived[],
    options: EmailOptions,
  ) {
    const news = new Map(arrived.map((one) => [one.userId, one]));
    const telling = { app, day: yield* today, options };
    yield* Effect.forEach(
      yield* readers(db, [...news.keys()]),
      (reader) => {
        const one = news.get(reader.id);
        return one ? emailTo(db, reader, one, telling) : Effect.void;
      },
      { concurrency: options.emailsTogether, discard: true },
    );
  },
  Effect.catchCause((cause) => Effect.logWarning("No email was sent", cause)),
);

/** The email that says it is on, which also shows whether one gets there. */
const welcome = Effect.fnUntraced(function* (
  db: Database.Db,
  person: string,
  language: Language,
  options: EmailOptions,
) {
  const [found] = yield* Effect.promise(() =>
    db.select({ email: users.email }).from(users).where(eq(users.id, person)),
  );
  const to = yield* toAddress(found?.email);
  const mailer = yield* Mailer.Mailer;
  const say = (key: MessageKey) => wordIn(language, key);
  const unsubscribe = unsubscribeAt(options, person);
  const title = say("newsEmail.onTitle");
  yield* Outgoing.once(
    db,
    {
      key: `on/${person}/${yield* Clock.currentTimeMillis}`,
      person,
      most: options.mostEmails,
    },
    mailer.send({
      to,
      from,
      subject: title,
      ...Letter.make({
        language,
        app: from.name,
        title,
        paragraphs: [say("newsEmail.onBody")],
        action: {
          label: say("newsEmail.onOpen"),
          url: `${options.site}/preferences?section=notifications`,
        },
        notes: notesOf(say, options.site, unsubscribe),
      }),
      unsubscribe,
    }),
  );
});

/** What someone chooses. It turns on only once a first email went out. */
export const chooseEmailNews = Effect.fnUntraced(function* (
  db: Database.Db,
  person: string,
  choice: EmailNewsChoice,
  options: EmailOptions,
) {
  const before = yield* Effect.promise(() => readEmailNews(db, person));
  if (choice.state === "on" && before.state === "off") {
    if (before.address === "unverified") return yield* new AddressRefused();
    yield* welcome(db, person, choice.language, options).pipe(
      Effect.tapError((error) => Effect.logWarning("No first email", error)),
      Effect.mapError(({ _tag }) =>
        _tag === "Refused" || _tag === "SchemaError"
          ? new AddressRefused()
          : new EmailUnavailable(),
      ),
    );
  }
  const now = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(() => setEmailNews(db, person, choice, now));
});
