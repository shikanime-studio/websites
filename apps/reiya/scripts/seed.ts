import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { faker } from "@faker-js/faker";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { seed } from "drizzle-seed";
import * as schema from "../src/schema";

const RE_SINGLE_QUOTE = /'/g;

async function main() {
  console.error("🌱 Generating seed data...");

  // Create in-memory DB
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  // drizzle-seed's declared BaseSQLiteDatabase generic rejects the Schema-typed
  // client; seeding runs on the schema-less overload of drizzle().
  const seedDb = drizzle(sqlite);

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
      "⚠️ No migrations folder found. drizzle-seed might fail if tables don't exist.",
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

  // Generate dummy data (using drizzle-seed)
  console.error("Generating dummy data...");
  const seedSchema = {
    users: schema.users,
    sessions: schema.sessions,
    accounts: schema.accounts,
    verifications: schema.verifications,
    // events: schema.events, // Exclude events to avoid conflict with static data
    series: schema.series,
    characters: schema.characters,
    makers: schema.makers,
    items: schema.items,
    votes: schema.votes,
    rateLimits: schema.rateLimits,
  };

  faker.seed(12345);
  const COUNT = 20;

  const userAvatars = faker.helpers.multiple(() => faker.image.avatar(), {
    count: COUNT,
  });
  const makerAvatars = faker.helpers.multiple(() => faker.image.avatar(), {
    count: COUNT,
  });
  const makerCovers = faker.helpers.multiple(
    () => faker.image.urlPicsumPhotos({ width: 800, height: 400 }),
    { count: COUNT },
  );
  const makerLinks = faker.helpers.multiple(
    (): string => faker.internet.url(),
    { count: COUNT },
  );
  const seriesNames = faker.helpers.multiple(
    () => faker.commerce.productName(),
    { count: COUNT },
  );
  const seriesImages = faker.helpers.multiple(
    () => faker.image.urlPicsumPhotos({ width: 400, height: 400 }),
    { count: COUNT },
  );
  const characterImages = faker.helpers.multiple(
    () => faker.image.urlPicsumPhotos({ width: 300, height: 400 }),
    { count: COUNT },
  );
  const itemNames = faker.helpers.multiple(() => faker.commerce.productName(), {
    count: COUNT,
  });
  const itemImages = faker.helpers.multiple(
    (): string => {
      const numImages = faker.number.int({ min: 1, max: 4 });
      const images = faker.helpers.multiple(
        () => ({
          src: faker.image.urlPicsumPhotos({
            width: 400,
            height: faker.number.int({ min: 300, max: 800 }),
          }),
          width: 400,
          height: faker.number.int({ min: 300, max: 800 }),
        }),
        { count: numImages },
      );
      return JSON.stringify(images);
    },
    { count: COUNT },
  );
  const itemPrices = faker.helpers.multiple(
    () => {
      const currency = faker.helpers.arrayElement(["JPY", "EUR", "USD"]);
      const from = faker.number.int({ min: 5, max: 200 });
      const to = from + faker.number.int({ max: 50 });
      return `${currency} ${from}-${to}`;
    },
    { count: COUNT },
  );

  await seed(seedDb, seedSchema, { count: COUNT, seed: 12345 }).refine((f) => ({
    users: {
      columns: {
        name: f.fullName(),
        email: f.email(),
        image: f.valuesFromArray({ values: userAvatars }),
      },
    },
    makers: {
      columns: {
        name: f.companyName(),
        description: f.loremIpsum({ sentencesCount: 2 }),
        avatarImageUrl: f.valuesFromArray({ values: makerAvatars }),
        avatarImageWidth: f.int({ minValue: 128, maxValue: 128 }),
        avatarImageHeight: f.int({ minValue: 128, maxValue: 128 }),
        coverImageUrl: f.valuesFromArray({ values: makerCovers }),
        coverImageWidth: f.int({ minValue: 800, maxValue: 800 }),
        coverImageHeight: f.int({ minValue: 400, maxValue: 400 }),
        links: f.valuesFromArray({ values: makerLinks }),
      },
    },
    series: {
      columns: {
        name: f.valuesFromArray({ values: seriesNames }),
        japaneseName: f.default({ defaultValue: null }),
        articleCount: f.int({ minValue: 0, maxValue: 99 }),
        description: f.loremIpsum({ sentencesCount: 3 }),
        imageUrl: f.valuesFromArray({ values: seriesImages }),
        imageWidth: f.int({ minValue: 400, maxValue: 400 }),
        imageHeight: f.int({ minValue: 400, maxValue: 400 }),
      },
    },
    characters: {
      columns: {
        name: f.fullName(),
        japaneseName: f.default({ defaultValue: null }),
        articleCount: f.int({ minValue: 0, maxValue: 99 }),
        description: f.loremIpsum({ sentencesCount: 2 }),
        imageUrl: f.valuesFromArray({ values: characterImages }),
        imageWidth: f.int({ minValue: 300, maxValue: 300 }),
        imageHeight: f.int({ minValue: 400, maxValue: 400 }),
      },
    },
    // events: ... // Excluded
    items: {
      columns: {
        name: f.valuesFromArray({ values: itemNames }),
        description: f.loremIpsum({ sentencesCount: 2 }),
        images: f.valuesFromArray({ values: itemImages }),
        price: f.valuesFromArray({ values: itemPrices }),
      },
    },
  }));

  // Manual relations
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
