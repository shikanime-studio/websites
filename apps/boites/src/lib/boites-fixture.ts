import type { Vfs } from "@shikanime-studio/vfs";
import type { BoitesOptions } from "../rpc/server";
import type { Schema } from "../schema";
import type { Storages } from "./storages";
import type { OpenBox, Store } from "./store";
import { readdirSync, readFileSync } from "node:fs";
import { clientOf } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { contentsOf } from "@shikanime-studio/vfs";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Redacted, Scope, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import { getPlatformProxy } from "wrangler";
import { handleRpc } from "../rpc/server";
import { openBox } from "./boxes";
import { r2Storage } from "./r2-storage";

/** What the tests share: Cloudflare's own database and bucket, run here. */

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

export const Site = "https://boites.test";
export const Fade = "https://fade.test";
/** Signs the passes. */
export const Secret = Redacted.make("secret of the tests");
export const Quota = 32 * 1024 * 1024;

interface Room {
  /** For each person. */
  readonly quota?: number;
  /** For each person, with credit. */
  readonly creditRoom?: number;
  readonly mostOfAll?: number;
  /** What they brought. */
  readonly ownOf?: Storages["ownOf"];
  readonly google?: Storages["google"];
}

export const storeOf = (
  { env }: Platform,
  {
    quota = Quota,
    creditRoom = 0,
    mostOfAll = Number.MAX_SAFE_INTEGER,
    google = "offered",
    ownOf = () => Effect.succeed(null),
  }: Room = {},
): Store => ({
  db: drizzle<Schema>(env.DB),
  storages: { studio: r2Storage(env.BUCKET), google, ownOf },
  quotaOf: () => Effect.succeed(quota),
  creditRoomOf: () => Effect.succeed(creditRoom),
  mostOfAll,
});

let people = 0;

/** Someone new, with room or without. */
export async function newPerson(
  { env: { DB } }: Platform,
  room: OpenBox["room"] = "some",
): Promise<string> {
  const id = `person-${String(people++)}`;
  await DB.prepare("insert into person (id, storage_since) values (?, ?)")
    .bind(id, room === "some" ? 1 : null)
    .run();
  return id;
}

/** The drive of someone new, for the code below the server. */
export async function newBox(platform: Platform, room?: Room) {
  const store = storeOf(platform, room);
  const person = await newPerson(platform);
  const caller = { app: "fade", person };
  const box = await Effect.runPromise(openBox(store, caller, "drive"));
  return { store, box, person };
}

const Bearer = /^Bearer ([^/]+)\/([^/]*)$/;

/** Who asks is said in the open. What Accounts signs is tested in `app`. */
export const ask = (
  platform: Platform,
  request: Request,
  options: Partial<BoitesOptions> = {},
): Promise<Response> =>
  handleRpc(request, {
    ...storeOf(platform),
    pages: [Fade],
    secret: Secret,
    callerOf: (headers) => {
      const [, app, person] =
        Bearer.exec(headers.get("authorization") ?? "") ?? [];
      return Effect.succeed(app ? { app, person: person || null } : null);
    },
    ...options,
  });

/** For what runs a client of the service, without a network. */
export const provideServer = (
  platform: Platform,
  options?: Partial<BoitesOptions>,
  headers: Record<string, string> = {},
) =>
  Effect.provideService(FetchHttpClient.Fetch, (input, init) => {
    const request = new Request(input, init);
    for (const [name, value] of Object.entries({ origin: Fade, ...headers })) {
      request.headers.set(name, value);
    }
    return ask(platform, request, options);
  });

export const tokenOf = (person: string, app = "fade") =>
  Effect.succeed(`${app}/${person}`);

/** A client works until its scope closes: here, as long as the tests run. */
export const lasting = Effect.provideService(Scope.Scope, Scope.makeUnsafe());

/** The service, as an app asks it for someone, or for no one with "". */
export const apiOf = (person: string, app?: string) =>
  clientOf(BoitesRpcs, { site: Site, token: tokenOf(person, app) }).pipe(
    Effect.provide(FetchHttpClient.layer),
    lasting,
  );

export const textFile = (vfs: typeof Vfs.Service, name: string, text: string) =>
  vfs.create({ folder: vfs.root, name, ...contentsOf(new Blob([text])) });

export const collect = <E>(stream: Stream.Stream<Uint8Array, E>) =>
  Effect.map(Stream.runCollect(stream), (chunks) =>
    chunks.flatMap((chunk) => [...chunk]),
  );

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
