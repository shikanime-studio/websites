import { languages } from "@shikanime-studio/design/i18n/languages";
import { Email } from "@shikanime-studio/email";
import { Schema } from "effect";

/** Who gets a link by email, and how that went. */

/** The most that one link goes to at a time. */
export const MaxRecipients = 20;

export const EmailOutcome = Schema.Literals([
  /** Nobody tried yet, or nobody said how it went. */
  "waiting",
  /** The service took it. That it arrived is more than anyone knows. */
  "sent",
  /** The address takes nothing from us, or is not there. */
  "refused",
  /** This person sent as many as a day allows. */
  "tooMany",
  /** The studio can't email this address, as it can't most of them yet. */
  "unreachable",
  /** The service did not take it now. Later it may. */
  "unavailable",
]);
// eslint-disable-next-line ts/no-redeclare
export type EmailOutcome = (typeof EmailOutcome)["Type"];

export const Recipient = Schema.Struct({
  email: Schema.String,
  outcome: EmailOutcome,
});
// eslint-disable-next-line ts/no-redeclare
export type Recipient = (typeof Recipient)["Type"];

export const Addresses = Schema.Array(Email.Address).check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MaxRecipients),
);

export const EmailLink = Schema.Struct({
  addresses: Addresses,
  /** What the email is written in. */
  language: Schema.Literals(languages.map(({ code }) => code)),
});

const isAddress = Schema.is(Email.Address);
const between = /[\s,;]+/;

export interface Written {
  /** Each once, however it was written. */
  readonly addresses: readonly Email.Address[];
  /** What was written that is no address. */
  readonly wrong: readonly string[];
}

/** The addresses in a text, with spaces, commas or lines between them. */
export function addressesIn(text: string): Written {
  const written = [
    ...new Set(
      text
        .split(between)
        .map((part) => part.toLowerCase())
        .filter((part) => part !== ""),
    ),
  ];
  return {
    addresses: written.filter(isAddress),
    wrong: written.filter((part) => !isAddress(part)),
  };
}

/** Something is written that can't be emailed as it is. */
export function areRecipientsWrong(text: string): boolean {
  const { addresses, wrong } = addressesIn(text);
  return wrong.length > 0 || addresses.length > MaxRecipients;
}

/** Those who got nothing. */
export const missedOf = (recipients: readonly Recipient[]) =>
  recipients.filter(({ outcome }) => outcome !== "sent");
