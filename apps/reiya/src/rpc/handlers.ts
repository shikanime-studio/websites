import type {
  ArtistType,
  CardData,
  ConventionType,
  ItemType,
} from "@shikanime-studio/reiya-sdk/contract";
import { NotConnected, ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect } from "effect";
import { faceOf, initialsFace, named } from "../lib/card";
import {
  conventionAddress,
  readDays,
  readPoint,
  readTimeZone,
  readWebsite,
  soonestFirst,
} from "../lib/conventions";
import { decided } from "../lib/decided";
import {
  findCharacters,
  getAllEvents,
  getAllMakers,
  getBestKnownCharacters,
  getEvent,
  getEventMakers,
  getMaker,
  readLinks,
} from "../lib/items";
import {
  allMerch,
  conventionsOf,
  getMerch,
  itemOf,
  madeBy,
  soldAt,
} from "../lib/merch";
import { shownPolicy } from "../lib/policy";
import { Sorties, sortiesPermission } from "../lib/sorties";
import { openDatabase } from "../platform";
import { categories } from "../schema";
import { ownMerchHandlers } from "./own-merch";

type Card = (typeof CardData)["Type"];
type Maker = Awaited<ReturnType<typeof getAllMakers>>[number];
type Event = Awaited<ReturnType<typeof getAllEvents>>[number];
type Character = Awaited<ReturnType<typeof getBestKnownCharacters>>[number];

const pictureOf = (
  src: string | null,
  width: number | null,
  height: number | null,
) => (src ? { src, width: width ?? 0, height: height ?? 0 } : null);

const portraitOf = (maker: Maker) =>
  pictureOf(
    maker.avatarImageUrl,
    maker.avatarImageWidth,
    maker.avatarImageHeight,
  );

const artistCard = (maker: Maker): Card => {
  const portrait = portraitOf(maker);
  const href = `/artists/${maker.id}`;
  return {
    id: maker.id,
    title: maker.name,
    images: portrait ? [portrait] : [],
    artist: { name: maker.name, avatar: faceOf(maker), href },
    href,
  };
};

const eventCard = (event: Event): Card => ({
  id: event.id,
  title: event.name,
  images: event.imageUrl
    ? [
        {
          src: event.imageUrl,
          width: event.imageWidth || 0,
          height: event.imageHeight || 0,
        },
      ]
    : [],
  artist: {
    ...named(event.locationName, "online"),
    avatar: {
      src: "https://placehold.co/100x100/e2e8f0/64748b?text=EV",
      width: 100,
      height: 100,
    },
  },
  startsAt: new Date(event.startsOn).toISOString(),
  href: conventionAddress(event.slug),
});

const readSource = ({
  name,
  url,
  licenseName,
  licenseUrl,
}: Character["source"]) =>
  name && url && licenseName && licenseUrl
    ? { name, url, licenseName, licenseUrl }
    : undefined;

const characterCard = (char: Character): Card => ({
  id: char.id,
  title: char.name,
  images: char.imageUrl
    ? [
        {
          src: char.imageUrl,
          width: char.imageWidth,
          height: char.imageHeight,
        },
      ]
    : [],
  artist: {
    ...named(char.seriesName, char.source.name ? "series" : "original"),
    avatar: initialsFace(char.seriesName?.slice(0, 2) ?? "OC"),
  },
  about: char.description ?? undefined,
  source: readSource(char.source),
  href: `/characters/${char.id}`,
});

export const getMerchCards = async () =>
  (await getMerch(openDatabase(), allMerch, new Date())).map(
    ({ card }) => card,
  );

export async function getItem(id: string): Promise<ItemType | null> {
  const db = openDatabase();
  const now = new Date();
  const [found] = await getMerch(db, itemOf(id), now);
  if (!found) return null;
  const { card, description, makerId, shopUrl } = found;
  const made = makerId ? await getMerch(db, madeBy(makerId), now) : [];
  const others = made.filter((piece) => piece.card.id !== id);
  return {
    ...{ card, description, shopUrl },
    more: others.map((piece) => piece.card),
  };
}

export async function getArtist(id: string): Promise<ArtistType | null> {
  const db = openDatabase();
  const now = new Date();
  const maker = await getMaker(db, id);
  if (!maker) return null;
  const [conventions, made] = await Promise.all([
    conventionsOf(db, id, now),
    getMerch(db, madeBy(id), now),
  ]);
  return {
    ...{ id, name: maker.name, description: maker.description },
    avatar: portraitOf(maker),
    cover: pictureOf(
      maker.coverImageUrl,
      maker.coverImageWidth,
      maker.coverImageHeight,
    ),
    links: readLinks(maker.links).flatMap((link) => readWebsite(link) ?? []),
    conventions,
    merch: made.map(({ card }) => card),
  };
}
export const getArtistCards = async () =>
  (await getAllMakers(openDatabase())).map(artistCard);
export const getEventCards = async () =>
  soonestFirst(
    await getAllEvents(openDatabase()),
    new Date().toISOString().slice(0, 10),
  ).map(eventCard);
export const getConvention = async (
  slug: string,
): Promise<ConventionType | null> => {
  const db = openDatabase();
  const event = await getEvent(db, slug);
  if (!event) return null;
  const [booths, made] = await Promise.all([
    getEventMakers(db, event.id),
    getMerch(db, soldAt(db, event.id), new Date()),
  ]);
  return {
    slug: event.slug,
    name: event.name,
    description: event.description,
    days: readDays(event.startsOn, event.endsOn),
    place: event.locationName || null,
    timezone: readTimeZone(event.timezone),
    point: readPoint(event.locationLat, event.locationLng),
    website: readWebsite(event.websiteUrl),
    booths: booths.map((maker) => ({
      id: maker.id,
      name: maker.name,
      avatar: faceOf(maker),
      itemCount: made.filter((item) => item.makerId === maker.id).length,
    })),
    merch: made.map(({ card }) => card),
  };
};
const shown = decided(shownPolicy);
const getCharacterCards = Effect.gen(function* () {
  const policy = yield* shown;
  const found = yield* Effect.promise(() =>
    getBestKnownCharacters(openDatabase(), policy),
  );
  return found.map(characterCard);
});
const getCategoriesRows = Effect.gen(function* () {
  const { mostCategories } = yield* shown;
  return yield* Effect.promise(() =>
    openDatabase().select().from(categories).limit(mostCategories),
  );
});
const findCharacterCards = Effect.fnUntraced(function* (words: string) {
  const policy = yield* shown;
  const found = yield* Effect.promise(() =>
    findCharacters(openDatabase(), { words, ...policy }),
  );
  return found.map(characterCard);
});
export const handlersLayer = ReiyaRpcs.toLayer({
  ...ownMerchHandlers,
  getCategories: () => getCategoriesRows,
  getMerchs: () => Effect.promise(getMerchCards),
  getArtists: () => Effect.promise(getArtistCards),
  getEvents: () => Effect.promise(getEventCards),
  getConvention: ({ slug }) => Effect.promise(() => getConvention(slug)),
  getItem: ({ id }) => Effect.promise(() => getItem(id)),
  getArtist: ({ id }) => Effect.promise(() => getArtist(id)),
  maySeeSorties: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const permission = yield* Effect.promise(() => sortiesPermission(id));
      if (permission === null) return yield* new NotConnected();
    }),
  getMySorties: ({ slug }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const { about } = yield* Sorties;
      return yield* about(
        yield* Effect.promise(() => sortiesPermission(id)),
        slug,
      );
    }),
  getCharacters: () => getCharacterCards,
  findCharacters: ({ words }) => findCharacterCards(words),
});
