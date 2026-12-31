import type { Changes, Placed } from "@shikanime-studio/boites-sdk/boxes";
import type { Entry, FolderEntry } from "@shikanime-studio/vfs";
import { PlacedSchema } from "@shikanime-studio/boites-sdk/boxes";
import { NaturalOrder, SearchText } from "@shikanime-studio/std";
import { Effect, Order, Schema } from "effect";

/** The names of all that someone has, which this device keeps to search. */
export const NamesSchema = Schema.Struct({
  /** To ask for what changed since. Null for a device that knows nothing. */
  next: Schema.NullOr(Schema.String),
  placed: Schema.Array(PlacedSchema),
});
export type Names = typeof NamesSchema.Type;

export const NoNames: Names = { next: null, placed: [] };

/**
 * What is known, with all that changed since. `ask` tells it a part at a time,
 * from the start when nothing is said.
 */
export const catchUp = <E, R>(
  { next, placed }: Names,
  ask: (since: string | undefined) => Effect.Effect<Changes, E, R>,
): Effect.Effect<Names, E, R> =>
  Effect.gen(function* () {
    const known = new Map(placed.map((one) => [one.entry.id, one]));
    let since = next ?? undefined;
    for (;;) {
      const news = yield* ask(since);
      if (news.kind === "reset") {
        known.clear();
        since = undefined;
        continue;
      }
      for (const one of news.changed) known.set(one.entry.id, one);
      for (const id of news.removed) known.delete(id);
      since = news.next;
      if (news.more === "no")
        return { next: since, placed: [...known.values()] };
    }
  });

export interface Found {
  readonly entry: Entry;
  /** The folders it is in, from the top down. */
  readonly path: readonly FolderEntry[];
}

const byName = Order.mapInput(
  NaturalOrder.natural,
  ({ entry }: Found) => entry.name,
);

/** What there is, each with the way to it, but for what no way leads to. */
export function withPaths(
  placed: readonly Placed[],
  root: string,
  isWanted: (entry: Entry) => boolean = () => true,
): readonly Found[] {
  const folders = new Map(
    placed.flatMap(({ entry, folder }) =>
      entry.kind === "folder" ? [[entry.id, { entry, folder }] as const] : [],
    ),
  );
  /** Null for what is in a folder that is not known, or no more. */
  const pathOf = (folder: string): readonly FolderEntry[] | null => {
    const path: FolderEntry[] = [];
    let id = folder;
    while (id !== root) {
      const above = folders.get(id);
      // Two changes heard apart could make a ring of folders for a moment.
      if (!above || path.length > folders.size) return null;
      path.unshift(above.entry);
      id = above.folder;
    }
    return path;
  };
  return placed
    .flatMap(({ entry, folder }): Found[] => {
      if (!isWanted(entry)) return [];
      const path = pathOf(folder);
      return path ? [{ entry, path }] : [];
    })
    .sort(byName);
}

/** What has every word of `query` in its name, wherever it is. */
export function find(
  placed: readonly Placed[],
  root: string,
  query: string,
): readonly Found[] {
  const words = SearchText.words(query);
  if (words.length === 0) return [];
  return withPaths(placed, root, (entry) => {
    const name = SearchText.fold(entry.name);
    return words.every((word) => name.includes(word));
  });
}
