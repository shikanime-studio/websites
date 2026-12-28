import type { SearchableItem } from "@astryxdesign/core/Typeahead";
import type { KnownPerson } from "../../rpc/contract";
import type { Invitee } from "../sortie/sharing";
import { parseInviteeInput } from "../sortie/sharing";

type Known = typeof KnownPerson.Type;

/** What the field knows of someone: an account, an earlier guest, or neither. */
export type GuestKind = "account" | "guest" | "new";

/** One line of the list. A pasted list of addresses is one line too. */
export type GuestItem = SearchableItem<{
  readonly kind: GuestKind;
  readonly guests: readonly Invitee[];
}>;

const MARKS = /\p{M}/gu;
const SPACES = /\s+/;

/** "Léa" is found by "lea". */
const plain = (text: string) =>
  text.normalize("NFD").replace(MARKS, "").toLowerCase();

const nameOf = ({ name, email }: Invitee) => name || email;

export const guestItem = (
  { name, email }: Invitee,
  kind: GuestKind = "new",
): GuestItem => ({
  id: email,
  label: nameOf({ name, email }),
  auxiliaryData: { kind, guests: [{ name, email }] },
});

const knownItem = (person: Known) =>
  guestItem(person, person.hasAccount ? "account" : "guest");

/** Whom to offer before anything is typed. */
export const everyone = (known: readonly Known[]): GuestItem[] =>
  known.map(knownItem);

/** Those whose name or address has every word of `text`, or whoever it names. */
export function findGuests(text: string, known: readonly Known[]): GuestItem[] {
  const words = plain(text).split(SPACES).filter(Boolean);
  const found = known.filter((person) => {
    const told = plain(`${person.name} ${person.email}`);
    return words.every((word) => told.includes(word));
  });
  const { invitees, invalid } = parseInviteeInput(text);
  const isKnown = invitees.every(({ email }) =>
    found.some((person) => person.email === email),
  );
  if (invitees.length === 0 || invalid.length > 0 || isKnown) {
    return found.map(knownItem);
  }
  const typed: GuestItem = {
    id: invitees.map(({ email }) => email).join(","),
    label: invitees.map(nameOf).join(", "),
    auxiliaryData: { kind: "new", guests: invitees },
  };
  return [typed, ...found.map(knownItem)];
}

/** Everyone once, in the order they were added. */
export const withGuests = (
  guests: readonly Invitee[],
  added: readonly Invitee[],
): Invitee[] =>
  [
    ...new Map(
      // The first one stays, and a Map keeps the last.
      [...guests, ...added].reverse().map((guest) => [guest.email, guest]),
    ).values(),
  ].reverse();
