import type { Language } from "@shikanime-studio/design/i18n/languages";
import type {
  Address,
  EmailOutcome,
  Recipient,
} from "@shikanime-studio/transfert-sdk/recipients";
import type { EmailPolicy } from "../policy";
import type { Stores } from "../stores";
import type { OpenedTransfer } from "../transfer-store";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { Email, Letter, Mailer, Outgoing } from "@shikanime-studio/email";
import { FileSize } from "@shikanime-studio/std";
import { isAtHandle } from "@shikanime-studio/transfert-sdk/recipients";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Option, Schema } from "effect";
import { filledIn } from "../../i18n/messages";
import { transferHandles, transferRecipients } from "../../schema";
import { tellHandle } from "./link-news";

/** The emails that bring people a link, one to each of them. */

const from = {
  name: "Shikanime Studio",
  email: Schema.decodeUnknownSync(Email.Address)("transfert@shikanime.studio"),
};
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
    key: Parameters<typeof filledIn>[1],
    blanks: Parameters<typeof filledIn>[2] = {},
  ) => filledIn(language, key, blanks);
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
        size: FileSize.format(size, language),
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
const tell = (
  db: Stores["db"],
  email: LinkEmail,
  to: Email.Address,
  { mostEmails }: Pick<EmailPolicy, "mostEmails">,
) =>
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
  db: Stores["db"],
  transferId: string,
  address: Address,
  outcome: EmailOutcome,
) =>
  Effect.promise(() =>
    isAtHandle(address)
      ? db
          .insert(transferHandles)
          .values({ transferId, handle: address.slice(1), outcome })
          .onConflictDoUpdate({
            target: [transferHandles.transferId, transferHandles.handle],
            set: { outcome },
          })
      : db
          .insert(transferRecipients)
          .values({ transferId, email: address, outcome })
          .onConflictDoUpdate({
            target: [transferRecipients.transferId, transferRecipients.email],
            set: { outcome },
          }),
  );

/**
 * Sends a link to each of these people, once: by email, or in the bell of who
 * has a handle. The sender is told how each went.
 */
export const emailLink = Effect.fn("emailLink")(function* (
  db: Stores["db"],
  email: LinkEmail,
  addresses: readonly Address[],
  policy: EmailPolicy,
) {
  const news = { ...email, most: policy.mostEmails };
  return yield* Effect.forEach(
    addresses,
    (address) =>
      Effect.gen(function* () {
        const outcome = yield* isAtHandle(address)
          ? tellHandle(db, news, address)
          : tell(db, email, address, policy);
        yield* keep(db, email.link.transfer.id, address, outcome);
        return { address, outcome } satisfies Recipient;
      }),
    { concurrency: policy.emailsTogether },
  );
});
