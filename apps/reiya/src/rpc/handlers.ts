import type {
  CardData,
  ConventionType,
} from "@shikanime-studio/reiya-sdk/contract";
import { NotConnected, ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect } from "effect";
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
  getEventItems,
  getEventMakers,
  getItemsWithMakers,
  getRecentItems,
  normalizeImages,
} from "../lib/items";
import { shownPolicy } from "../lib/policy";
import { readPrice } from "../lib/price";
import { Sorties, sortiesPermission } from "../lib/sorties";
import { openDatabase } from "../platform";
import { categories } from "../schema";

type Card = (typeof CardData)["Type"];
type ItemWithMaker = Awaited<ReturnType<typeof getItemsWithMakers>>[number];
type Maker = Awaited<ReturnType<typeof getAllMakers>>[number];
type Event = Awaited<ReturnType<typeof getAllEvents>>[number];
type Character = Awaited<ReturnType<typeof getBestKnownCharacters>>[number];
type RecentItem = Awaited<ReturnType<typeof getRecentItems>>[number];

const fallbackAvatar = (label: string) => ({
  src: `https://placehold.co/100x100/ccc/FFF?text=${encodeURIComponent(label)}`,
  width: 100,
  height: 100,
});

const makerAvatar = (maker: ItemWithMaker["maker"]) =>
  maker?.avatarImageUrl
    ? {
        src: maker.avatarImageUrl,
        width: maker.avatarImageWidth ?? 0,
        height: maker.avatarImageHeight ?? 0,
      }
    : fallbackAvatar(maker?.name ?? "?");

const wideFallback = (name: string, palette: string) => ({
  src: `https://placehold.co/600x400/${palette}?text=${encodeURIComponent(name)}`,
  width: 600,
  height: 400,
});

const named = (
  name: string | null | undefined,
  nameless: NonNullable<Card["artist"]["nameless"]>,
) => (name ? { name } : { name: "", nameless });

const merchCard = (item: ItemWithMaker): Card => ({
  id: item.id,
  title: item.name,
  images: normalizeImages(item.images),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: makerAvatar(item.maker),
  },
  status: "OPEN",
  price: readPrice(item.price) ?? undefined,
  href: `/items/${item.id}`,
});

const artistCard = (maker: Maker): Card => ({
  id: maker.id,
  title: maker.name,
  images: [
    maker.avatarImageUrl
      ? {
          src: maker.avatarImageUrl,
          width: maker.avatarImageWidth ?? 0,
          height: maker.avatarImageHeight ?? 0,
        }
      : wideFallback(maker.name, "ffe4e6/be123c"),
  ],
  artist: {
    name: maker.name,
    avatar: makerAvatar(maker),
  },
  status: "OPEN",
  href: `/artists/${maker.id}`,
});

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
  status: "OPEN",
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
    avatar: fallbackAvatar(char.seriesName?.slice(0, 2) ?? "OC"),
  },
  about: char.description ?? undefined,
  source: readSource(char.source),
  href: `/characters/${char.id}`,
});

const showcaseCard = (item: RecentItem): Card => ({
  id: item.id,
  title: item.name,
  images: normalizeImages(item.images),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: makerAvatar(item.maker),
  },
  status: item.availability === "available" ? "OPEN" : "CLOSED",
  price: readPrice(item.price) ?? undefined,
  href: `/items/${item.id}`,
});

export const getCategoriesRows = async () => {
  const db = openDatabase();
  const rows = await db.select().from(categories);
  return rows.slice(0, 8);
};

export const getMerchCards = async () =>
  (await getItemsWithMakers(openDatabase())).map(merchCard);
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
    getEventItems(db, event.id),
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
      avatar: makerAvatar(maker),
      itemCount: made.filter((item) => item.makerId === maker.id).length,
    })),
    merch: made.map(merchCard),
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
const findCharacterCards = Effect.fnUntraced(function* (words: string) {
  const policy = yield* shown;
  const found = yield* Effect.promise(() =>
    findCharacters(openDatabase(), { words, ...policy }),
  );
  return found.map(characterCard);
});
const getShowcaseCards = Effect.gen(function* () {
  const { mostShowcases } = yield* shown;
  const recent = yield* Effect.promise(() =>
    getRecentItems(openDatabase(), mostShowcases),
  );
  return recent.map(showcaseCard);
});

export const handlersLayer = ReiyaRpcs.toLayer({
  getCategories: () => Effect.promise(getCategoriesRows),
  getMerchs: () => Effect.promise(getMerchCards),
  getArtists: () => Effect.promise(getArtistCards),
  getEvents: () => Effect.promise(getEventCards),
  getConvention: ({ slug }) => Effect.promise(() => getConvention(slug)),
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
  getShowcases: () => getShowcaseCards,
});
