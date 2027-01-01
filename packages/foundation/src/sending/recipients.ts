import type { Address } from "@shikanime-studio/transfert-sdk/recipients";
import {
  addressesIn,
  MaxRecipients,
} from "@shikanime-studio/transfert-sdk/recipients";

/** Who is about to get a link: email addresses and handles, one at a time. */
export interface Recipients {
  readonly added: readonly Address[];
  /** What is in the field, which counts too: nobody has to add the last one. */
  readonly typing: string;
}

export const noRecipients: Recipients = { added: [], typing: "" };

/** Everyone who gets it, each once. */
export const everyoneIn = ({
  added,
  typing,
}: Recipients): readonly Address[] => [
  ...new Set([...added, ...addressesIn(typing).addresses]),
];

/** Takes the addresses out of the field. What is none stays, to be corrected. */
export const add = (recipients: Recipients): Recipients => ({
  added: everyoneIn(recipients),
  typing: addressesIn(recipients.typing).wrong.join(" "),
});

const Between = /[\s,;]/;

/**
 * Keyboards of phones write a space after a word. One without an `@` may be the
 * start of more, so it waits to be added by who writes it.
 */
const isOneWord = (typing: string) =>
  !typing.includes("@") && !Between.test(typing.trim());

/** Several at once, as from a list that is pasted, are added right away. */
export const type = (recipients: Recipients, typing: string): Recipients =>
  Between.test(typing) && !isOneWord(typing)
    ? add({ ...recipients, typing })
    : { ...recipients, typing };

export const remove = (
  { added, typing }: Recipients,
  address: Address,
): Recipients => ({ added: added.filter((one) => one !== address), typing });

/** What is typed that is no address, if anything. */
export const wrongIn = ({ typing }: Recipients): string | undefined =>
  addressesIn(typing).wrong[0];

export const areTooMany = (recipients: Recipients): boolean =>
  everyoneIn(recipients).length > MaxRecipients;

/** Someone is written who can't get it as it is. */
export const areWrong = (recipients: Recipients): boolean =>
  wrongIn(recipients) !== undefined || areTooMany(recipients);
