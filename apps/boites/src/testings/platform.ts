import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";

/** Cloudflare's own database and bucket, run here, and what is in them. */

type Env = Pick<Cloudflare.Env, "DB" | "BUCKET">;
export type Platform = Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

/** They are empty, with every table that the service has. */
export async function startPlatform(): Promise<Platform> {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../../migrations/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, folder), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => platform.env.DB.prepare(statement));
    await platform.env.DB.batch(statements);
  }
  return platform;
}

/** The names of all that is in the bucket. */
export async function objects({ env: { BUCKET } }: Platform) {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await BUCKET.list({ ...(cursor && { cursor }) });
    keys.push(...page.objects.map(({ key }) => key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return keys.sort();
}

/** What has to be in the bucket, and nothing else. */
export async function needed({ env: { DB } }: Platform) {
  const { results } = await DB.prepare(
    `select 'contents/' || id as key from (
       select content_id as id from entry where content_id is not null
       union select content_id from retention_content)
     where id not in (select id from content where storage <> 'studio')
     order by key`,
  ).all<{ key: string }>();
  return results.map(({ key }) => key);
}

/**
 * People whose count of bytes is not what the contents and the uploads of their
 * boxes add up to.
 */
export async function miscounted({ env: { DB } }: Platform) {
  const { results } = await DB.prepare(
    `select id, used_bytes, (
       select coalesce(sum(size_bytes), 0) from (
         select box_id, size_bytes from content where storage = 'studio'
         union all select box_id, size_bytes from upload
           where finished_at is null and storage = 'studio')
       join box on box.id = box_id where box.person_id = person.id) as added
     from person where used_bytes <> added`,
  ).all();
  return results;
}
