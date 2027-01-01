import type { PhotoEdits, Stamp, Version } from "./edits";
import { Equal } from "effect";
import {
  commit,
  currentFork,
  isSaved,
  open,
  shownVersion,
  withoutDraft,
} from "./edits";
import { hasMarks, mergeMarks, sameMarks } from "./marks";
import { newestOf } from "./written-edits";

/**
 * Puts together what was done to one photo in two places, such as this device
 * and the drive.
 *
 * Versions are never rewritten, so both sets of them are kept. Where only one
 * side went on, a fork moves forward. Where both did, one line keeps the fork
 * and the other becomes a fork of its own. Which one does not depend on who
 * asks, so devices that exchange their edits in any order end up the same.
 *
 * Only ids and parents are read here, never what a version looks like.
 */

type Fork = PhotoEdits["forks"][number];
type Versions = ReadonlyMap<string, Version>;

/** Where a fork may have got to, according to each side. */
interface Claim {
  readonly name: string;
  readonly heads: readonly string[];
}

/** The versions that lead to this one, oldest first, and itself. */
function pathTo(versions: Versions, id: string): Version[] {
  const path: Version[] = [];
  const seen = new Set<string>();
  let version = versions.get(id);
  while (version && !seen.has(version.id)) {
    seen.add(version.id);
    path.push(version);
    version =
      version.parent === null ? undefined : versions.get(version.parent);
  }
  return path.reverse();
}

/** The same order everywhere, also for versions of the same instant. */
const byAge = (a: Version, b: Version): number =>
  a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The line that keeps the fork, and where each other line left it. */
function settle(versions: Versions, heads: readonly string[]) {
  let paths = heads.map((head) => pathTo(versions, head));
  const left: { readonly first: Version; readonly heads: string[] }[] = [];
  for (let depth = 0; ; depth++) {
    const further = paths.filter((path) => path.length > depth);
    // What stopped here is behind the others, unless all of them did.
    if (further.length === 0) return { head: paths[0]!.at(-1)!.id, left };
    const lines = new Map<Version, Version[][]>();
    for (const path of further) {
      const first = path[depth]!;
      lines.set(first, [...(lines.get(first) ?? []), path]);
    }
    const [kept, ...others] = [...lines.keys()].sort(byAge);
    for (const first of others) {
      left.push({
        first,
        heads: lines.get(first)!.map((path) => path.at(-1)!.id),
      });
    }
    paths = lines.get(kept!)!;
  }
}

function settleForks(versions: Versions, forks: readonly Fork[]): Fork[] {
  const claims = new Map<string, Claim>();
  const claim = (id: string, { name, heads }: Claim) => {
    const known = claims.get(id);
    claims.set(id, {
      name: known && known.name < name ? known.name : name,
      heads: [...(known?.heads ?? []), ...heads],
    });
  };
  for (const { id, name, head } of forks) claim(id, { name, heads: [head] });

  const settled: Fork[] = [];
  while (claims.size > 0) {
    // A line that leaves a fork gets a longer id, so no claim comes too late.
    const id = [...claims.keys()].reduce((a, b) =>
      b.length < a.length ? b : a,
    );
    const { name, heads } = claims.get(id)!;
    claims.delete(id);
    const { head, left } = settle(versions, heads);
    settled.push({ id, name, head });
    // Named after its first version, which stays the same as the line grows:
    // when it is met again, it is known to be the same line.
    for (const { first, heads } of left) {
      claim(`${id}~${first.id}`, { name: `${name}: ${first.label}`, heads });
    }
  }
  return settled;
}

/** Someone who only looked at a photo has nothing to add to its history. */
export const isUntouched = (edits: PhotoEdits): boolean =>
  edits.versions.length === 1 && edits.forks.length === 1 && !hasMarks(edits);

/** What is no version yet becomes one, unless they made one of the same. */
function withVersion(mine: PhotoEdits, theirs: PhotoEdits, stamp: Stamp) {
  const { id } = shownVersion(mine);
  const isMade =
    mine.shown === undefined &&
    theirs.versions.some(
      ({ parent, stack }) => parent === id && Equal.equals(stack, mine.draft),
    );
  return isMade ? withoutDraft(mine) : commit(mine, stamp);
}

/**
 * My edits, with theirs. I stay on my own line, which moves forward when they
 * went on from it, unless I am looking at an older version of it. What is not a
 * version yet becomes one first.
 */
export function mergeEdits(
  mine: PhotoEdits,
  theirs: PhotoEdits,
  stamp: Stamp,
): PhotoEdits {
  const saved = withVersion(mine, theirs, stamp);
  const isMineBlank = isUntouched(saved);
  if (isUntouched(theirs)) {
    const isTheirsFirst =
      isMineBlank && byAge(theirs.versions[0]!, saved.versions[0]!) < 0;
    return isTheirsFirst ? open(theirs, theirs.fork) : saved;
  }
  if (isMineBlank) return open(theirs, theirs.fork);

  const known = new Map(saved.versions.map((version) => [version.id, version]));
  const added = theirs.versions.filter(({ id }) => !known.has(id));
  const versions = [...saved.versions, ...added];
  const byId = new Map(versions.map((version) => [version.id, version]));
  const settled = settleForks(byId, [...saved.forks, ...theirs.forks]);

  const { id, head } = currentFork(saved);
  const continues = (fork: Fork) =>
    pathTo(byId, fork.head).some((version) => version.id === head);
  const line =
    settled.find((fork) => fork.id === id && continues(fork)) ??
    settled.find((fork) => fork.id.startsWith(`${id}~`) && continues(fork)) ??
    settled.find(continues)!;
  const marks = mergeMarks(saved, theirs);
  const merged = open(
    { ...saved, ...marks, versions, forks: settled },
    line.id,
  );
  const { shown, draft } = saved;
  return shown === undefined ? merged : { ...merged, shown, draft };
}

/** A draft is theirs to make a version of, unless there is nothing here. */
function addToNothing(mine: PhotoEdits, theirs: PhotoEdits, stamp: Stamp) {
  if (!isSaved(theirs)) return newestOf(theirs);
  const all = mergeEdits(mine, theirs, stamp);
  return sameHistory(all, mine) ? mine : all;
}

/**
 * My edits, with what is new in theirs. Where nothing is, mine are as they were,
 * and what is no version yet stays so.
 */
export function addEdits(
  mine: PhotoEdits,
  theirs: PhotoEdits,
  stamp: Stamp,
): PhotoEdits {
  if (sameHistory(mine, theirs)) return mine;
  if (isUntouched(mine) && isSaved(mine))
    return addToNothing(mine, theirs, stamp);
  const versions = withoutDraft(mine);
  const all = mergeEdits(versions, withoutDraft(theirs), stamp);
  if (sameHistory(all, versions)) return mine;
  return versions === mine
    ? all
    : mergeEdits(mine, withoutDraft(theirs), stamp);
}

/** Whether both hold the same but for which version is on screen. */
export function sameHistory(a: PhotoEdits, b: PhotoEdits): boolean {
  const heads = new Map(b.forks.map((fork) => [fork.id, fork]));
  const versions = new Set(b.versions.map(({ id }) => id));
  return (
    a.versions.length === b.versions.length &&
    a.forks.length === b.forks.length &&
    a.versions.every(({ id }) => versions.has(id)) &&
    a.forks.every(({ id, name, head }) => {
      const other = heads.get(id);
      return other?.head === head && other.name === name;
    }) &&
    sameMarks(a, b)
  );
}

/**
 * What to keep of a photo where something is kept already, which another window
 * may have added to. Mine stay as they are, unless that has more than they do.
 */
export function withKept(
  mine: PhotoEdits,
  kept: PhotoEdits,
  stamp: Stamp,
): PhotoEdits {
  const { stack } = shownVersion(mine);
  const all = mergeEdits({ ...mine, draft: stack }, kept, stamp);
  return sameHistory(all, mine) ? mine : mergeEdits(mine, kept, stamp);
}

/** Whether both also go on from it in the same way, version or not. */
export const sameEdits = (a: PhotoEdits, b: PhotoEdits): boolean =>
  sameHistory(a, b) && Equal.equals(newestOf(a).draft, newestOf(b).draft);
