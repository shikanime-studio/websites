import type {
  EmailOutcome,
  Recipient,
} from "@shikanime-studio/app/sending/recipients";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { DriveFiles } from "../drive/drive-store";
import type { OpenedTransfer } from "../transfer-store";
import { transferUrl } from "@shikanime-studio/app/access/transfer";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { Email, Letter, Mailer, Outgoing } from "@shikanime-studio/email";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { Effect, Option, Schema } from "effect";
import { wordIn } from "../../i18n/messages";
import { transferRecipients } from "../../schema";

/** The emails that bring people a link, one to each of them. */

/** How many someone sends in 24 hours. */
export const mostEmails = 50;

const from = {
  name: "Shikanime Studio",
  email: Schema.decodeUnknownSync(Email.Address)("transfert@shikanime.studio"),
};
const blank = /\{(\w+)\}/g;
const toAddress = Schema.decodeUnknownOption(Email.Address);

export interface LinkSender {
  /** By their id in Accounts, which their emails count for. */
  readonly person: string;
  readonly name: string;
  readonly email: string;
}

export interface LinkEmail {
  /** Where Transfert is. */
  readonly site: string;
  readonly sender: LinkSender;
  readonly link: OpenedTransfer;
  readonly language: Language;
}

/** What the email of a link says. It never has the password. */
export function letterOf({
  site,
  sender,
  link: { transfer, files },
  language,
}: LinkEmail): Letter.Letter {
  const say = (
    key: Parameters<typeof wordIn>[1],
    blanks: Readonly<Record<string, string>> = {},
  ) =>
    wordIn(language, key).replace(
      blank,
      (all, name: string) => blanks[name] ?? all,
    );
  const size = files.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);
  const date = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "medium",
  }).format(transfer.expiresAt);
  return {
    language,
    app: "Transfert",
    title: say("email.title", { name: sender.name }),
    paragraphs: [
      ...(transfer.title ? [transfer.title] : []),
      ...(transfer.message ? [transfer.message] : []),
      say("email.about", {
        count: String(files.length),
        size: formatBytes(size, language),
        date,
      }),
      ...(transfer.passwordHash === null
        ? []
        : [say("email.password", { name: sender.name })]),
    ],
    action: { label: say("email.open"), url: transferUrl(site, transfer.id) },
    notes: [
      { text: say("email.why", { name: sender.name, email: sender.email }) },
      { text: say("email.careful") },
    ],
  };
}

/**
 * What the service says of an address that nothing is wrong with. On its free
 * plan it only reaches those that are confirmed in the studio's account.
 */
const outOfPlan: ReadonlySet<string> = new Set([
  "E_RECIPIENT_NOT_ALLOWED",
  "E_RECIPIENT_PLAN_RESTRICTED",
]);

/** Tells one person, and says how it went. It never fails. */
const tell = (db: DriveFiles["db"], email: LinkEmail, to: Email.Address) =>
  Effect.gen(function* () {
    const mailer = yield* Effect.serviceOption(Mailer.Mailer);
    if (Option.isNone(mailer)) return "unreachable" as const;
    const { link, sender } = email;
    const letter = letterOf(email);
    const replyTo = toAddress(sender.email);
    yield* Outgoing.once(
      db,
      {
        key: `link/${link.transfer.id}/${to}`,
        person: sender.person,
        most: mostEmails,
      },
      mailer.value.send({
        to,
        from: { ...from, name: `${sender.name} (Transfert)` },
        ...(Option.isSome(replyTo) ? { replyTo: replyTo.value } : {}),
        subject: link.transfer.title
          ? `${letter.title}: ${link.transfer.title}`
          : letter.title,
        ...Letter.make(letter),
      }),
    );
    return "sent" as const;
  }).pipe(
    Effect.catchTags({
      AlreadySent: () => Effect.succeed("sent" as const),
      TooMany: () => Effect.succeed("tooMany" as const),
      Refused: ({ code }) =>
        Effect.succeed(
          outOfPlan.has(code) ? ("unreachable" as const) : ("refused" as const),
        ),
      Unavailable: () => Effect.succeed("unavailable" as const),
      Unknown: () => Effect.succeed("unavailable" as const),
    }),
  );

const keep = (
  db: DriveFiles["db"],
  transferId: string,
  email: string,
  outcome: EmailOutcome,
) =>
  Effect.promise(() =>
    db
      .insert(transferRecipients)
      .values({ transferId, email, outcome })
      .onConflictDoUpdate({
        target: [transferRecipients.transferId, transferRecipients.email],
        set: { outcome },
      }),
  );

/**
 * Emails a link to each of these people, once. Everyone gets an email of their
 * own, and the sender is told how each went.
 */
export const emailLink = Effect.fn("emailLink")(function* (
  db: DriveFiles["db"],
  email: LinkEmail,
  addresses: readonly Email.Address[],
) {
  return yield* Effect.forEach(
    addresses,
    (to) =>
      Effect.gen(function* () {
        const outcome = yield* tell(db, email, to);
        yield* keep(db, email.link.transfer.id, to, outcome);
        return { email: to, outcome } satisfies Recipient;
      }),
    { concurrency: 5 },
  );
});
