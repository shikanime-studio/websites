import type { Written } from "@shikanime-studio/transfert-sdk/recipients";
import {
  addressesIn,
  MaxRecipients,
} from "@shikanime-studio/transfert-sdk/recipients";

type Address = Written["addresses"][number];

/** Who is about to get a link by email, one address at a time. */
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

/** Several at once, as from a list that is pasted, are added right away. */
export const type = (recipients: Recipients, typing: string): Recipients =>
  Between.test(typing)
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

/** Someone is written who can't be emailed as it is. */
export const areWrong = (recipients: Recipients): boolean =>
  wrongIn(recipients) !== undefined || areTooMany(recipients);
