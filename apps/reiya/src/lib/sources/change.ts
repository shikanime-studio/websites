import type { ExternalIdType, FoundType } from "./source";
import { Option, Schema } from "effect";
import { mergeLinks, mergeValue } from "./merge";
import { Found } from "./source";

/** What a source says of a thing that people may correct in Reiya. */
export type Values = Pick<
  FoundType,
  "name" | "japaneseName" | "description" | "articleCount"
>;

/** What Reiya has of something that a source brought before. */
export interface Known {
  /** Null when someone took it out of Reiya. It is not brought back. */
  readonly now: (Values & { readonly id: string }) | null;
  /** What the source said of it then. */
  readonly content: unknown;
}

/** What to write for one thing. */
export interface Change {
  readonly kind: "added" | "changed";
  readonly id: string;
  readonly values: Values;
  readonly found: FoundType;
  /** The series that a character is now in, and no longer in. */
  readonly links: {
    readonly added: readonly ExternalIdType[];
    readonly removed: readonly ExternalIdType[];
  };
}

const readContent = Schema.decodeUnknownOption(Found);
const isSame = Schema.toEquivalence(Found);

const seriesOf = (found: FoundType) =>
  found._tag === "Character" ? found.series : [];

/** What a source found that is new, or that it says otherwise than before. */
export function changeOf(
  found: FoundType,
  known: Known | undefined,
  newId: string,
): Option.Option<Change> {
  if (known === undefined) {
    return Option.some({
      kind: "added",
      id: newId,
      values: found,
      found,
      links: mergeLinks([], seriesOf(found)),
    });
  }
  const { now, content } = known;
  if (now === null) return Option.none();
  // What was kept in an older shape can't be told from what someone wrote.
  const before = Option.getOrElse(readContent(content), () => null);
  if (before !== null && isSame(before, found)) return Option.none();
  const said: Values = found;
  const merged = <K extends keyof Values>(key: K): Values[K] =>
    before === null
      ? now[key]
      : mergeValue<Values[K]>(
          now[key],
          (before satisfies Values)[key],
          said[key],
        );
  return Option.some({
    kind: "changed",
    id: now.id,
    values: {
      name: merged("name"),
      japaneseName: merged("japaneseName"),
      description: merged("description"),
      articleCount: merged("articleCount"),
    },
    found,
    links: mergeLinks(before === null ? [] : seriesOf(before), seriesOf(found)),
  });
}
