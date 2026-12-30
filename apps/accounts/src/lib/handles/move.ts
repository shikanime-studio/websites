/**
 * Which handles go from the pages of Sorties to the people of Accounts, once,
 * when Accounts starts to keep them. Used by `scripts/move-handles.mjs`.
 */

/** A page of Sorties, and who it belongs to. */
export interface Page {
  readonly handle: string;
  /** Their id in Accounts, unless they never came by it. */
  readonly person: string | null;
  readonly email: string;
}

export interface Person {
  readonly id: string;
  readonly email: string;
  /** What they have in Accounts already. */
  readonly username: string | null;
}

export interface Move {
  /** Who gets which one. */
  readonly given: readonly { readonly id: string; readonly handle: string }[];
  /** What stays as it is in Sorties, and why. */
  readonly left: readonly {
    readonly handle: string;
    readonly why: "nobody" | "has-another" | "taken";
  }[];
}

/** Nobody loses what they have in Accounts, and none goes to two people. */
export function moveOf(
  pages: readonly Page[],
  people: readonly Person[],
): Move {
  const given: { id: string; handle: string }[] = [];
  const left: { handle: string; why: Move["left"][number]["why"] }[] = [];
  const names = new Map(people.map(({ id, username }) => [id, username]));
  const taken = new Set([...names.values()].filter((name) => name !== null));

  for (const { handle, person, email } of pages) {
    const owner =
      people.find(({ id }) => id === person) ??
      // Sorties gives the page of an address to who signs in with it.
      (person === null
        ? people.find(
            (known) => known.email.toLowerCase() === email.toLowerCase(),
          )
        : undefined);
    const has = owner && names.get(owner.id);
    if (has === handle) continue;
    if (!owner) left.push({ handle, why: "nobody" });
    else if (has) left.push({ handle, why: "has-another" });
    else if (taken.has(handle)) left.push({ handle, why: "taken" });
    else {
      given.push({ id: owner.id, handle });
      names.set(owner.id, handle);
      taken.add(handle);
    }
  }
  return { given, left };
}
