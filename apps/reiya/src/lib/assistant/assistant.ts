import type { AnswersOf } from "@shikanime-studio/mcp/answers";
import type { Card, CardList } from "@shikanime-studio/reiya-sdk/contract";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import {
  failedIn,
  readNow,
} from "@shikanime-studio/foundation/assistant/reading";
import { answering, cannot } from "@shikanime-studio/mcp/answers";
import { tools } from "@shikanime-studio/mcp/reiya";
import { Effect } from "effect";
import {
  eventsAtom,
  foundCharactersAtom,
  getConvention,
  merchsAtom,
} from "../../rpc/client";
import { SITE } from "../config";
import { searchCards } from "../search";

/** What Reiya answers an assistant, which is what anybody can see in it. */

const failed = failedIn("Reiya");

/** As many as fit in an answer when none are asked for. */
const Usual = 30;

/** Cards lead to a page of Reiya, or of another site. */
const pageOf = ({ href }: Card) =>
  URL.canParse(href, SITE) ? new URL(href, SITE).href : null;

const outlineOf = (card: Card) => ({
  id: card.id,
  title: card.title,
  by: card.artist.name || null,
  page: pageOf(card),
  ...(card.about === undefined ? {} : { about: card.about }),
  ...(card.source === undefined
    ? {}
    : {
        source: {
          name: card.source.name,
          url: card.source.url,
          license: card.source.licenseName,
        },
      }),
});

const merchOf = (card: Card) => ({
  ...outlineOf(card),
  status: card.status,
  ...(card.price === undefined ? {} : { price: card.price }),
});

/** Some of the cards, and how many there are, so that nobody takes it for all. */
const some = (cards: CardList, search: string | undefined, limit = Usual) => {
  const found =
    search === undefined
      ? cards
      : searchCards(cards, search, ({ name }) => name);
  return { total: found.length, cards: found.slice(0, limit) };
};

const slugOf = ({ href }: Card) => href.split("/").at(-1) ?? "";

export const answersFor = (
  registry: AtomRegistry,
): AnswersOf<typeof tools> => ({
  list_conventions: ({ search, limit }) =>
    readNow(registry, eventsAtom).pipe(
      Effect.mapError(failed),
      Effect.map((all) => {
        const { total, cards } = some(all, search, limit);
        return {
          value: {
            total,
            conventions: cards.map((card) => ({
              ...outlineOf(card),
              id: slugOf(card),
              starts: card.startsAt ?? null,
            })),
          },
        };
      }),
    ),

  get_convention: Effect.fnUntraced(function* ({ convention: slug }) {
    const found = yield* Effect.tryPromise({
      try: () => getConvention(slug),
      catch: () => failed({ _tag: "NoAnswer" }),
    });
    if (!found) {
      return yield* cannot(
        `Reiya knows no convention ${slug}. Use an id from list_conventions.`,
      );
    }
    const { name, days, place, timezone, description, website } = found;
    return {
      value: {
        ...{ id: slug, name, days, place, timezone, description, website },
        booths: found.booths.map((booth) => ({
          name: booth.name,
          items: booth.itemCount,
        })),
        merch: found.merch.map(merchOf),
        page: `${SITE}/events/${slug}`,
      },
    };
  }),

  list_merch: ({ search, limit }) =>
    readNow(registry, merchsAtom).pipe(
      Effect.mapError(failed),
      Effect.map((all) => {
        const { total, cards } = some(all, search, limit);
        return { value: { total, merch: cards.map(merchOf) } };
      }),
    ),

  find_characters: ({ name, limit }) =>
    readNow(registry, foundCharactersAtom(name)).pipe(
      Effect.mapError(failed),
      Effect.map((all) => {
        const { total, cards } = some(all, undefined, limit);
        return { value: { total, characters: cards.map(outlineOf) } };
      }),
    ),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering("Reiya", tools, answersFor(registry));
