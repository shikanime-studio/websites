import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "../src/schema";

const RE_SINGLE_QUOTE = /'/g;

/** How many there are of each thing that is made up. */
const COUNT = 20;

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

async function main() {
  console.error("🌱 Generating seed data...");

  // Create in-memory DB
  const sqlite = new DatabaseSync(":memory:");
  const db = drizzle(
    (query, values, method) => {
      const statement = sqlite.prepare(query);
      if (method === "run") {
        statement.run(...values);
        return Promise.resolve({ rows: [] });
      }
      statement.setReturnArrays(true);
      return Promise.resolve({ rows: statement.all(...values) });
    },
    { schema },
  );

  // We look for migrations to create tables in the in-memory DB
  const migrationsFolder = "./migrations";
  if (fs.existsSync(migrationsFolder)) {
    const files = fs
      .readdirSync(migrationsFolder)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      const content = fs.readFileSync(`${migrationsFolder}/${file}`, "utf-8");
      // Split by statement breakpoint if present, or just execute
      // drizzle-kit generated migrations often use `--> statement-breakpoint`
      const statements = content.split("--> statement-breakpoint");
      for (const statement of statements) {
        if (statement.trim()) {
          try {
            sqlite.exec(statement);
          } catch (e) {
            console.error(
              `Warning executing migration statement from ${file}:`,
              e,
            );
          }
        }
      }
    }
  } else {
    console.error(
      "⚠️ No migrations folder found. there are no tables to fill.",
    );
  }

  // Insert static data from seeds folder
  console.error("Inserting static data from seeds folder...");
  const seedsFolder = "./seeds";
  if (fs.existsSync(seedsFolder)) {
    const files = fs
      .readdirSync(seedsFolder)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      console.error(`  - Executing ${file}`);
      const content = fs.readFileSync(`${seedsFolder}/${file}`, "utf-8");
      const statements = content.split(";"); // Simple split by semicolon
      for (const statement of statements) {
        if (statement.trim()) {
          try {
            sqlite.exec(statement);
          } catch (e) {
            console.error(`Warning executing statement from ${file}:`, e);
          }
        }
      }
    }
  }

  // Static categories data
  const categoriesData = [
    { name: "Stickers", icon: "🏷️" },
    { name: "Prints", icon: "🎨" },
    { name: "Mugs", icon: "☕" },
    { name: "Keychains", icon: "🔑" },
    { name: "Apparel", icon: "👕" },
    { name: "Plushies", icon: "🧸" },
    { name: "Pins", icon: "📍" },
    { name: "Doujinshi", icon: "📚" },
  ];

  try {
    await db.insert(schema.categories).values(categoriesData);
  } catch (e) {
    console.error(
      "Error inserting static data (tables might not exist or constraint violation):",
      e,
    );
  }

  console.error("Making up the rest...");
  const madeOn = (index: number) => {
    const day = new Date(Date.UTC(2024, 0, 1 + index * 30));
    return { createdAt: day, updatedAt: day };
  };

  await db.insert(schema.users).values(
    some((id, index) => ({
      ...{ id, name: personOf(id), email: `person${id}@example.com` },
      image: pictureOf(`user${id}`, 128, 128),
      ...{ emailVerified: index % 2 === 0, ...madeOn(index) },
    })),
  );
  await db.insert(schema.makers).values(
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
  await db.insert(schema.series).values(
    some((id, index) => ({
      ...{ id, name: `${pick(adjectives, index)} ${pick(places, index)}` },
      ...{ articleCount: (index * 37) % 100, description: textOf(index, 3) },
      imageUrl: pictureOf(`series${id}`, 400, 400),
      ...{ imageWidth: 400, imageHeight: 400 },
    })),
  );
  await db.insert(schema.characters).values(
    some((id, index) => ({
      ...{ id, name: personOf(String(index + 7)) },
      ...{ articleCount: (index * 53) % 100, description: textOf(index, 2) },
      imageUrl: pictureOf(`character${id}`, 300, 400),
      ...{ imageWidth: 300, imageHeight: 400 },
    })),
  );
  await db.insert(schema.items).values(
    some((id, index) => ({
      ...{ id, name: `${pick(adjectives, index)} ${pick(things, index)}` },
      description: textOf(index, 2),
      images: Array.from({ length: 1 + (index % 4) }, (_, picture) => {
        const height = 300 + ((index * 131 + picture * 97) % 500);
        const src = pictureOf(`item${id}-${String(picture)}`, 400, height);
        return { src, width: 400, height };
      }),
      price: `${pick(["JPY", "EUR", "USD"], index)} ${String(5 + index * 9)}-${String(9 + index * 11)}`,
      // One for each maker, so every convention has something to show.
      ...{ makerId: id, ...madeOn(index) },
    })),
  );

  // What belongs together
  console.error("Seeding relations...");
  const seededUsers = await db.select().from(schema.users);
  const seededMakers = await db.select().from(schema.makers);
  const seededEvents = await db.select().from(schema.events);
  const seededSeries = await db.select().from(schema.series);
  const seededCharacters = await db.select().from(schema.characters);

  const insertSafe = async (table: any, values: any) => {
    try {
      await db.insert(table).values(values).onConflictDoNothing();
    } catch {
      // ignore
    }
  };

  if (seededUsers.length > 0 && seededMakers.length > 0) {
    for (const user of seededUsers) {
      const maker =
        seededMakers[Math.floor(Math.random() * seededMakers.length)]!;
      await insertSafe(schema.userMakers, {
        userId: user.id,
        makerId: maker.id,
      });
    }
  }

  if (seededEvents.length > 0 && seededMakers.length > 0) {
    for (const event of seededEvents) {
      const maker =
        seededMakers[Math.floor(Math.random() * seededMakers.length)]!;
      await insertSafe(schema.eventMakers, {
        eventId: event.id,
        makerId: maker.id,
      });
    }
  }

  if (seededUsers.length > 0 && seededSeries.length > 0) {
    for (const user of seededUsers) {
      const followed =
        seededSeries[Math.floor(Math.random() * seededSeries.length)]!;
      await insertSafe(schema.userSeries, {
        userId: user.id,
        seriesId: followed.id,
      });
    }
  }

  if (seededUsers.length > 0 && seededCharacters.length > 0) {
    for (const user of seededUsers) {
      const character =
        seededCharacters[Math.floor(Math.random() * seededCharacters.length)]!;
      await insertSafe(schema.userCharacters, {
        userId: user.id,
        characterId: character.id,
      });
    }
  }

  // Half of the characters come from a source, which has no pictures of them.
  await db.insert(schema.sources).values({
    id: "sample",
    name: "Sample source",
    websiteUrl: "https://example.com/",
    licenseName: "Sample license",
    licenseUrl: "https://example.com/license",
  });
  for (const [index, character] of seededCharacters.entries()) {
    const from = seededSeries[index];
    if (index % 2 === 1 || !from) continue;
    await db
      .update(schema.characters)
      .set({ japaneseName: `見本${String(index)}号`, imageUrl: null })
      .where(eq(schema.characters.id, character.id));
    await db
      .insert(schema.characterSeries)
      .values({ characterId: character.id, seriesId: from.id });
    await db.insert(schema.sourceEntries).values({
      sourceId: "sample",
      externalId: String(index),
      sourceUrl: `https://example.com/${String(index)}`,
      characterId: character.id,
      content: {},
      changedAt: new Date(0),
    });
  }

  // Dump to SQL
  const tables = [
    "category",
    "event",
    "user",
    "maker",
    "series",
    "character",
    "item",
    "user_maker",
    "user_series",
    "user_character",
    "item_series",
    "source",
    "source_entry",
    "character_series",
  ];

  let outputSql = "-- Generated seed data\n";

  for (const table of tables) {
    try {
      const statement = sqlite.prepare(`SELECT * FROM ${table}`);
      const rows: Array<Record<string, unknown>> = [];
      for (const row of statement.iterate()) {
        if (typeof row === "object" && row !== null) {
          rows.push({ ...row });
        }
      }
      if (rows.length === 0) continue;

      outputSql += `\n-- Data for ${table}\n`;

      for (const row of rows) {
        const columns = Object.keys(row);
        const values = Object.values(row).map((v) => {
          if (v === null) return "NULL";
          if (typeof v === "string")
            return `'${v.replace(RE_SINGLE_QUOTE, "''")}'`;
          if (typeof v === "number") return v;
          if (typeof v === "boolean") return v ? 1 : 0;
          if (v instanceof Date) return `'${v.toISOString()}'`;
          if (typeof v === "object")
            return `'${JSON.stringify(v).replace(RE_SINGLE_QUOTE, "''")}'`;
          return v;
        });

        outputSql += `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});\n`;
      }
    } catch (e) {
      console.error(`Skipping table ${table} (maybe not created?):`, e);
    }
  }

  // A convention that is already there keeps its own id, so its makers find it
  // by its slug, which is the same everywhere.
  outputSql += "\n-- Data for event_maker\n";
  const slugs = new Map(seededEvents.map((event) => [event.id, event.slug]));
  for (const { eventId, makerId } of await db
    .select()
    .from(schema.eventMakers)) {
    outputSql += `INSERT OR IGNORE INTO event_maker (event_id, maker_id) SELECT id, '${makerId}' FROM event WHERE slug = '${slugs.get(eventId)}';\n`;
  }

  // Write to Temp File
  const tempDir = os.tmpdir();
  const seedFile = path.join(tempDir, `seed-${Date.now()}.sql`);
  fs.writeFileSync(seedFile, outputSql);
  // `pnpm db:seed` captures stdout to find the file it must execute, so this
  // one line *is* the program's output.
  process.stdout.write(`${seedFile}\n`);
}

main().catch(console.error);
