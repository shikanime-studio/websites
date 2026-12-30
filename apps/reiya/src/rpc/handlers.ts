import type {
  CardData,
  ConventionType,
} from "@shikanime-studio/reiya-sdk/contract";
import { ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect, Hash } from "effect";
import {
  conventionAddress,
  readDays,
  readPoint,
  readTimeZone,
  readWebsite,
  soonestFirst,
} from "../lib/conventions";
import { createD1Database } from "../lib/db";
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
import { readPrice } from "../lib/price";
import { Sorties, sortiesPermission } from "../lib/sorties";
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

/**
 * A number below `end` that stands in until there are reviews. It is the same
 * for a card each time, or what is written there would jump as it is read again.
 */
const standIn = (what: string, id: string, end: number) =>
  Math.abs(Hash.string(`${what} ${id}`)) % end;

const merchCard = (item: ItemWithMaker): Card => ({
  id: item.id,
  title: item.name,
  images: normalizeImages(item.images),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: makerAvatar(item.maker),
  },
  rating: 5,
  reviewCount: 12,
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
    verified: true,
  },
  rating: 5,
  reviewCount: standIn("reviews", maker.id, 50) + 1,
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
    verified: true,
  },
  rating: 5,
  reviewCount: standIn("reviews", event.id, 100) + 10,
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
  rating: 0,
  reviewCount: 0,
  status: "OPEN",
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
    verified: true,
    level: standIn("level", item.id, 20) + 1,
  },
  rating: (30 + standIn("rating", item.id, 21)) / 10,
  reviewCount: standIn("reviews", item.id, 100),
  status: item.availability === "available" ? "OPEN" : "CLOSED",
  price: readPrice(item.price) ?? undefined,
  href: `/items/${item.id}`,
});

export const getCategoriesRows = async () => {
  const db = createD1Database();
  const rows = await db.select().from(categories);
  return rows.slice(0, 8);
};

export const getMerchCards = async () =>
  (await getItemsWithMakers(createD1Database())).map(merchCard);
export const getArtistCards = async () =>
  (await getAllMakers(createD1Database())).map(artistCard);
export const getEventCards = async () =>
  soonestFirst(
    await getAllEvents(createD1Database()),
    new Date().toISOString().slice(0, 10),
  ).map(eventCard);
export const getConvention = async (
  slug: string,
): Promise<ConventionType | null> => {
  const db = createD1Database();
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
export const getCharacterCards = async () =>
  (await getBestKnownCharacters(createD1Database())).map(characterCard);
export const findCharacterCards = async (words: string) =>
  (await findCharacters(createD1Database(), words)).map(characterCard);
export const getShowcaseCards = async () =>
  (await getRecentItems(createD1Database(), 20)).map(showcaseCard);

export const handlersLayer = ReiyaRpcs.toLayer({
  getCategories: () => Effect.promise(getCategoriesRows),
  getMerchs: () => Effect.promise(getMerchCards),
  getArtists: () => Effect.promise(getArtistCards),
  getEvents: () => Effect.promise(getEventCards),
  getConvention: ({ slug }) => Effect.promise(() => getConvention(slug)),
  getMySorties: ({ slug }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const { about } = yield* Sorties;
      return yield* about(
        yield* Effect.promise(() => sortiesPermission(id)),
        slug,
      );
    }),
  getCharacters: () => Effect.promise(getCharacterCards),
  findCharacters: ({ words }) =>
    Effect.promise(() => findCharacterCards(words)),
  getShowcases: () => Effect.promise(getShowcaseCards),
});
