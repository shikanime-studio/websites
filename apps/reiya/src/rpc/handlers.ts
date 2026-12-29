import type { CardData, ConventionType } from "./contract";
import { Effect } from "effect";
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
  getAllCharacters,
  getAllEvents,
  getAllMakers,
  getEvent,
  getEventItems,
  getEventMakers,
  getItemsWithMakers,
  getRecentItems,
  normalizeImages,
} from "../lib/items";
import { readPrice } from "../lib/price";
import { categories } from "../schema";
import { group } from "./contract";

type Card = (typeof CardData)["Type"];
type ItemWithMaker = Awaited<ReturnType<typeof getItemsWithMakers>>[number];
type Maker = Awaited<ReturnType<typeof getAllMakers>>[number];
type Event = Awaited<ReturnType<typeof getAllEvents>>[number];
type Character = Awaited<ReturnType<typeof getAllCharacters>>[number];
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
  images: normalizeImages(item.imageUrls),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: makerAvatar(item.maker),
  },
  rating: 5,
  reviewCount: 12,
  status: "OPEN",
  price: readPrice(item.priceRange) ?? undefined,
  href: `/items/${String(item.id)}`,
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
  reviewCount: Math.floor(Math.random() * 50) + 1,
  status: "OPEN",
  href: `/artists/${String(maker.id)}`,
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
    ...named(event.location, "online"),
    avatar: {
      src: "https://placehold.co/100x100/e2e8f0/64748b?text=EV",
      width: 100,
      height: 100,
    },
    verified: true,
  },
  rating: 5,
  reviewCount: Math.floor(Math.random() * 100) + 10,
  status: "OPEN",
  startsAt: new Date(event.startsAt).toISOString(),
  href: conventionAddress(event.slug),
});

const characterCard = (char: Character): Card => ({
  id: char.id,
  title: char.name,
  images: [
    char.imageUrl
      ? {
          src: char.imageUrl,
          width: char.imageWidth || 0,
          height: char.imageHeight || 0,
        }
      : wideFallback(char.name, "ffe4e6/be123c"),
  ],
  artist: {
    ...named(undefined, "original"),
    avatar: {
      src: "https://placehold.co/100x100/e2e8f0/64748b?text=OC",
      width: 100,
      height: 100,
    },
    verified: true,
  },
  rating: 5,
  reviewCount: Math.floor(Math.random() * 200) + 10,
  status: "OPEN",
  href: `/characters/${String(char.id)}`,
});

const showcaseCard = (item: RecentItem): Card => ({
  id: item.id,
  title: item.name,
  images: normalizeImages(item.imageUrls),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: makerAvatar(item.maker),
    verified: true,
    level: Math.floor(Math.random() * 20) + 1,
  },
  rating: Number.parseFloat((Math.random() * 2 + 3).toFixed(1)),
  reviewCount: Math.floor(Math.random() * 100),
  status:
    item.availabilityStatus?.toUpperCase() === "AVAILABLE" ? "OPEN" : "CLOSED",
  price: readPrice(item.priceRange) ?? undefined,
  href: `/items/${String(item.id)}`,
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
    days: readDays(event.startsAt, event.endsAt),
    place: event.location || null,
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
  (await getAllCharacters(createD1Database())).map(characterCard);
export const getShowcaseCards = async () =>
  (await getRecentItems(createD1Database(), 20)).map(showcaseCard);

export const handlersLayer = group.toLayer({
  getCategories: () => Effect.promise(getCategoriesRows),
  getMerchs: () => Effect.promise(getMerchCards),
  getArtists: () => Effect.promise(getArtistCards),
  getEvents: () => Effect.promise(getEventCards),
  getConvention: ({ slug }) =>
    Effect.promise(() => getConvention(slug)),
  getCharacters: () => Effect.promise(getCharacterCards),
  getShowcases: () => Effect.promise(getShowcaseCards),
});
