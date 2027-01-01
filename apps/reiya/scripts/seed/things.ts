import type { Tables } from "./database";
import * as schema from "../../src/schema";

/** How many there are of each thing that is made up. */
const COUNT = 20;

const categories = [
  { name: "Stickers", icon: "🏷️" },
  { name: "Prints", icon: "🎨" },
  { name: "Mugs", icon: "☕" },
  { name: "Keychains", icon: "🔑" },
  { name: "Apparel", icon: "👕" },
  { name: "Plushies", icon: "🧸" },
  { name: "Pins", icon: "📍" },
  { name: "Doujinshi", icon: "📚" },
];
const people = ["Aiko", "Bruno", "Chiyo", "Dana", "Emil", "Fumi", "Goro"];
const families = ["Arai", "Blanc", "Chiba", "Dubois", "Endo", "Fabre"];
const circles = ["Works", "& Friends", "Press", "Atelier", "Club"];
const adjectives = ["Silent", "Electric", "Paper", "Hidden", "Last", "Tiny"];
const places = ["Garden", "Harbor", "Railway", "Academy", "Moon"];
const things = ["Keychain", "Print", "Mug", "Plushie", "Sticker Set"];
const sentences = [
  "Drawn by hand and made in small numbers.",
  "First shown at a convention in summer.",
  "It comes in a paper sleeve.",
  "There may be another one next year.",
  "Made with three friends over one winter.",
];

const pick = (all: readonly string[], index: number): string =>
  all[index % all.length] ?? "";

const personOf = (id: string) =>
  `${pick(people, Number(id))} ${pick(families, Number(id))}`;

const textOf = (index: number, count: number) =>
  Array.from({ length: count }, (_, next) =>
    pick(sentences, index + next),
  ).join(" ");

const pictureOf = (name: string, width: number, height: number) =>
  `https://picsum.photos/seed/${name}/${String(width)}/${String(height)}`;

/** Things with an id, "0", "1" and so on: the same at every run. */
const some = <A>(make: (id: string, index: number) => A): A[] =>
  Array.from({ length: COUNT }, (_, index) => make(String(index), index));

const madeOn = (index: number) => {
  const day = new Date(Date.UTC(2024, 0, 1 + index * 30));
  return { createdAt: day, updatedAt: day };
};

const addUsers = (db: Tables) =>
  db.insert(schema.users).values(
    some((id, index) => ({
      ...{ id, name: personOf(id), email: `person${id}@example.com` },
      image: pictureOf(`user${id}`, 128, 128),
      ...{ emailVerified: index % 2 === 0, ...madeOn(index) },
    })),
  );

const addMakers = (db: Tables) =>
  db.insert(schema.makers).values(
    some((id, index) => ({
      ...{ id, name: `${pick(people, index)} ${pick(circles, index)}` },
      description: textOf(index, 2),
      avatarImageUrl: pictureOf(`maker${id}`, 128, 128),
      ...{ avatarImageWidth: 128, avatarImageHeight: 128 },
      coverImageUrl: pictureOf(`cover${id}`, 800, 400),
      ...{ coverImageWidth: 800, coverImageHeight: 400 },
      ...{ links: [`https://example.com/maker/${id}`], ...madeOn(index) },
    })),
  );

const addSeries = (db: Tables) =>
  db.insert(schema.series).values(
    some((id, index) => ({
      ...{ id, name: `${pick(adjectives, index)} ${pick(places, index)}` },
      ...{ articleCount: (index * 37) % 100, description: textOf(index, 3) },
      imageUrl: pictureOf(`series${id}`, 400, 400),
      ...{ imageWidth: 400, imageHeight: 400 },
    })),
  );

const addCharacters = (db: Tables) =>
  db.insert(schema.characters).values(
    some((id, index) => ({
      ...{ id, name: personOf(String(index + 7)) },
      ...{ articleCount: (index * 53) % 100, description: textOf(index, 2) },
      imageUrl: pictureOf(`character${id}`, 300, 400),
      ...{ imageWidth: 300, imageHeight: 400 },
    })),
  );

const picturesOfItem = (id: string, index: number) =>
  Array.from({ length: 1 + (index % 4) }, (_, picture) => {
    const height = 300 + ((index * 131 + picture * 97) % 500);
    const src = pictureOf(`item${id}-${String(picture)}`, 400, height);
    return { src, width: 400, height };
  });

const priceOf = (index: number) =>
  `${pick(["JPY", "EUR", "USD"], index)} ${String(5 + index * 9)}-${String(9 + index * 11)}`;

/** What each of the `things` is, in their order. */
const kinds = ["keychains", "prints", "mugs", "plushies", "stickers"];

const addItems = (db: Tables) =>
  db.insert(schema.items).values(
    some((id, index) => ({
      ...{ id, name: `${pick(adjectives, index)} ${pick(things, index)}` },
      description: textOf(index, 2),
      images: picturesOfItem(id, index),
      price: priceOf(index),
      categoryId: pick(kinds, index),
      availability:
        index % 5 === 3 ? ("unavailable" as const) : ("available" as const),
      // One for each maker, so every convention has something to show.
      ...{ makerId: id, ...madeOn(index) },
    })),
  );

/** Everything that stands by itself. */
export async function addThings(db: Tables) {
  await db
    .insert(schema.categories)
    .values(
      categories.map((category) => ({
        id: category.name.toLowerCase(),
        ...category,
      })),
    )
    .onConflictDoNothing();
  await addUsers(db);
  await addMakers(db);
  await addSeries(db);
  await addCharacters(db);
  await addItems(db);
}
