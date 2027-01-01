import { HandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { Email } from "@shikanime-studio/email";
import { Schema } from "effect";

/**
 * Who gets a link, and how that went: by email, or in the notifications of who
 * has a handle in the studio.
 */

/** The most that one link goes to at a time. */
export const MaxRecipients = 20;

export const EmailOutcome = Schema.Literals([
  /** Nobody tried yet, or nobody said how it went. */
  "waiting",
  /** The service took it. That it arrived is more than anyone knows. */
  "sent",
  /** The address takes nothing from us, or is not there. They muted us. */
  "refused",
  /** Nobody has this handle. */
  "nobody",
  /** This person sent as many as a day allows. */
  "tooMany",
  /** The studio can't email this address, as it can't most of them yet. */
  "unreachable",
  /** The service, or Accounts, did not take it now. Later it may. */
  "unavailable",
]);

export type EmailOutcome = (typeof EmailOutcome)["Type"];

const isHandle = Schema.is(HandleSchema);

/** A handle with an `@` before it, which no email address starts with. */
export const AtHandle = Schema.String.check(
  Schema.makeFilter(
    (written) =>
      (written.startsWith("@") && isHandle(written.slice(1))) ||
      "Expected a handle, such as @mika",
  ),
).pipe(Schema.brand("@shikanime-studio/transfert-sdk/AtHandle"));
export type AtHandle = (typeof AtHandle)["Type"];

/** Where someone gets a link. */
export const Address = Schema.Union([Email.Address, AtHandle]);
export type Address = (typeof Address)["Type"];

export const isAtHandle = Schema.is(AtHandle);

export const Recipient = Schema.Struct({
  /** An `Address`, as it was written. */
  address: Schema.String,
  outcome: EmailOutcome,
});

export type Recipient = (typeof Recipient)["Type"];

export const Addresses = Schema.Array(Address).check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MaxRecipients),
);

export const EmailLink = Schema.Struct({
  addresses: Addresses,
  /** What an email is written in. */
  language: Schema.Literals(languages.map(({ code }) => code)),
});

const isAddress = Schema.is(Address);
const between = /[\s,;]+/;

export interface Written {
  /** Each once, however it was written. */
  readonly addresses: readonly Address[];
  /** What was written that is no address. */
  readonly wrong: readonly string[];
}

/**
 * A handle needs no `@` when nothing else is there. In a list it does, or the
 * names beside pasted addresses would send the link to strangers.
 */
const withAt = (parts: readonly string[]): readonly string[] => {
  const [only] = parts;
  return parts.length === 1 && only !== undefined && isHandle(only)
    ? [`@${only}`]
    : parts;
};

/** The addresses in a text, with spaces, commas or lines between them. */
export function addressesIn(text: string): Written {
  const parts = text
    .split(between)
    .map((part) => part.toLowerCase())
    .filter((part) => part !== "");
  const written = [...new Set(withAt(parts))];
  return {
    addresses: written.filter(isAddress),
    wrong: written.filter((part) => !isAddress(part)),
  };
}

/** Those who got nothing. */
export const missedOf = (recipients: readonly Recipient[]) =>
  recipients.filter(({ outcome }) => outcome !== "sent");
