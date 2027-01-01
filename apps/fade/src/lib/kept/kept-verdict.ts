/**
 * What to do about a module that someone added, by what this device has of it,
 * what Boites has, and what both had the last time that they were the same.
 */

/** A module that someone syncs. All others are only on this device. */
export interface Agreed {
  /** What both sides had last, as the digest of it. Not before it was sent. */
  readonly digest?: string;
  /** What someone did here since, of which Boites has to hear. */
  readonly since?: "apart" | "deleted";
}

/** What a file says instead of a module. */
export type Gone = "apart" | "deleted";

export type Verdict =
  /** It is only on this device, whatever is there. */
  | "leave"
  /** Both have the same. */
  | "same"
  /** It is new here, or changed only here. */
  | "send"
  /** It is new there, or changed only there. */
  | "take"
  /** It changed on both, so someone has to choose. */
  | "choose"
  /** It was deleted here. */
  | "delete there"
  /** Someone stopped its sync here. */
  | "part there"
  /** It was deleted on another device. */
  | "delete here"
  /** It is no longer synced. What is here stays. */
  | "forget";

interface Sides {
  readonly here: string | undefined;
  readonly last: Agreed | undefined;
  readonly there: { readonly digest: string } | Gone | undefined;
}

/** What someone did here goes to Boites, whatever they added here since. */
function afterwards({ here, last, there }: Sides): Verdict {
  if (typeof there !== "object") return "forget";
  if (last?.since === "apart") return "part there";
  if (there.digest === last?.digest) return "delete there";
  return here === undefined ? "take" : "forget";
}

/**
 * Nothing is deleted that changed on the other side since: then the change is
 * worth more. And a file that is only missing deletes nothing, since that is
 * also how it looks when someone chose another place for their files.
 */
export function verdictOn(sides: Sides): Verdict {
  const { here, last, there } = sides;
  if (last?.since !== undefined) return afterwards(sides);
  if (here === undefined) return typeof there === "object" ? "take" : "forget";
  if (!last) return "leave";
  if (last.digest !== undefined) {
    if (there === "apart") return "forget";
    if (there === "deleted")
      return last.digest === here ? "delete here" : "send";
  }
  if (typeof there !== "object") return "send";
  if (here === there.digest) return "same";
  if (there.digest === last.digest) return "send";
  return here === last.digest ? "take" : "choose";
}
