import type { GivenRole } from "@shikanime-studio/app/access/project-roles";
import { GivenRoleSchema } from "@shikanime-studio/app/access/project-roles";
import { Schema } from "effect";

/**
 * Who Sorties put in the project of a sortie, and as what: by their id in
 * Accounts, their role. It is kept beside the project, so that Accounts is only
 * asked when someone joined or left. Whoever its owner put there, or took out,
 * in Accounts is left alone.
 */

export type Seats = ReadonlyMap<string, GivenRole>;

const SeatsText = Schema.fromJsonString(
  Schema.Array(Schema.Tuple([Schema.String, GivenRoleSchema])),
);
const decode = Schema.decodeUnknownOption(SeatsText);

/** What can't be read counts as nobody: they are then put there again. */
export const readSeats = (text: string): Seats => {
  const read = decode(text);
  return new Map(read._tag === "Some" ? read.value : []);
};

export const writeSeats = (seats: Seats): string =>
  Schema.encodeSync(SeatsText)([...seats]);

export interface SeatChange {
  readonly person: string;
  /** Null for who left. */
  readonly role: GivenRole | null;
}

/** What to change in the project to go from one to the other. */
export function changesBetween(from: Seats, to: Seats): SeatChange[] {
  // Who left goes first, whatever happens to the rest.
  const gone = [...from.keys()]
    .filter((person) => !to.has(person))
    .map((person) => ({ person, role: null }));
  const put = [...to]
    .filter(([person, role]) => from.get(person) !== role)
    .map(([person, role]) => ({ person, role }));
  return [...gone, ...put];
}
