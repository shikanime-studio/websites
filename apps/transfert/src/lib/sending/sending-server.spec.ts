import type { Caller } from "@shikanime-studio/sdk/caller";
import type { RpcGroup } from "effect/rpc";
import type { Schema } from "../../schema";
import type { ProfileType } from "./person";
import type { SendingOptions } from "./sending-server";
import { readdirSync, readFileSync } from "node:fs";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  sendingPath,
  SendingRpcs,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import {
  fileUrl,
  MaxFileBytes,
} from "@shikanime-studio/transfert-sdk/transfer";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Layer, Redacted, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { plenty } from "../drive/drive-fixture";
import { answerSending, receiveFile } from "./sending-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 60_000 });

/**
 * What another app asks, from its request to a database and a bucket that are
 * Cloudflare's own, run here. Only Accounts is made up: a token is the app and
 * the person.
 */

const Site = "https://transfert.test";
type Env = Pick<Cloudflare.Env, "DB" | "BUCKET">;
let platform: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

beforeAll(async () => {
  platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../../../migrations/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, folder), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => platform.env.DB.prepare(statement));
    await platform.env.DB.batch(statements);
  }
}, 60_000);
afterAll(() => platform.dispose());

const callerOf = (headers: Headers): Promise<Caller | null> => {
  const token = headers.get("authorization") ?? "";
  const [app = "", subject = ""] = token.replace("Bearer ", "").split("/");
  return Promise.resolve(app && subject ? { app, subject, token } : null);
};

const profileFor = (subject: string): ProfileType => ({
  sub: subject,
  name: subject,
  email: `${subject}@Example.com`,
  email_verified: true,
});

interface Asking {
  readonly app: string;
  readonly person: string;
}

const tokenOf = ({ app, person }: Asking) => `${app}/${person}`;

const optionsWith = (options: Partial<SendingOptions>): SendingOptions => ({
  db: drizzle<Schema>(platform.env.DB),
  bucket: platform.env.BUCKET,
  ...plenty,
  site: Site,
  secret: Redacted.make("secret"),
  mailer: Layer.empty,
  callerOf,
  profileOf: ({ subject }) => Promise.resolve(profileFor(subject)),
  sized: async (body, size) => {
    const bytes = new Uint8Array(await new Response(body).arrayBuffer());
    if (bytes.length !== size) throw new Error("Not that many bytes");
    return bytes;
  },
  ...options,
});

type Calls = RpcGroup.Rpcs<typeof SendingRpcs>;

/** Another app, whose requests go straight to the server that is tested. */
const ask = <A, E>(
  who: Asking,
  use: Parameters<typeof askApp<Calls, A, E>>[2],
  options: Partial<SendingOptions> = {},
) =>
  askApp(
    SendingRpcs,
    { url: `${Site}${sendingPath}`, token: tokenOf(who), within: 9000 },
    use,
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerSending(new Request(input, init), optionsWith(options)),
    ),
    Effect.result,
    Effect.runPromise,
  );

const put = (
  who: Asking,
  id: string,
  position: number,
  bytes: Uint8Array,
): Promise<Response> =>
  receiveFile(
    new Request(fileUrl(Site, id, position), {
      method: "PUT",
      headers: { authorization: `Bearer ${tokenOf(who)}` },
      body: new Uint8Array(bytes),
    }),
    optionsWith({}),
  );

interface NewFile {
  readonly name: string;
  readonly size: number;
}
const reserve = (
  who: Asking,
  files: readonly NewFile[],
  title = "",
  options?: Partial<SendingOptions>,
) => ask(who, (transfert) => transfert.open({ title, files }), options);
const open = async (who: Asking, files: Sent[], title = "") =>
  Result.getOrThrow(
    await reserve(
      who,
      files.map(({ name, bytes }) => ({ name, size: bytes.length })),
      title,
    ),
  );
const revoke = (who: Asking, id: string) =>
  ask(who, (transfert) => transfert.revoke({ id }));
const done = Result.succeed(undefined);
const refused = Result.fail(new NotAuthorized());

const contentsOf = async (id: string, position: number) => {
  const object = await platform.env.BUCKET.get(`${id}/${String(position)}`);
  return object && new Uint8Array(await object.arrayBuffer());
};
const count = (table: "transfer" | "user", where: string, value: string) =>
  platform.env.DB.prepare(
    `select count(*) as count from ${table} where ${where} = ?`,
  )
    .bind(value)
    .first("count");

const file = fc.record({
  name: fc.string({ minLength: 1, maxLength: 30 }),
  bytes: fc.uint8Array({ minLength: 1, maxLength: 60 }),
});
type Sent = typeof file extends fc.Arbitrary<infer File> ? File : never;
const asking = fc.record({
  app: fc.constantFrom("sorties", "fade"),
  person: fc.uuid(),
});
const few = { numRuns: 15 };

describe("files that an app sends for someone", () => {
  it("are kept as they were sent, in that person's list", async () => {
    await fc.assert(
      fc.asyncProperty(
        asking,
        fc.array(file, { minLength: 1, maxLength: 20 }),
        fc.string({ maxLength: 200 }),
        async (who, files, title) => {
          const { id, expiresAt } = await open(who, files, title);
          expect(expiresAt).toBeGreaterThan(Date.now());
          for (const [at, { bytes }] of files.entries()) {
            expect((await put(who, id, at, bytes)).status).toBe(204);
          }
          const { results } = await platform.env.DB.prepare(
            `select filename, size_bytes, title, sent_with, email from transfer
             join transfer_file on transfer_id = transfer.id
             join user on user.id = user_id
             where user_id = (select user_id from account where account_id = ?)
             order by position`,
          )
            .bind(who.person)
            .all();
          expect(results).toEqual(
            files.map(({ name, bytes }) => ({
              filename: name,
              size_bytes: bytes.length,
              title: title || null,
              sent_with: who.app,
              email: `${who.person}@example.com`,
            })),
          );
          for (const [at, { bytes }] of files.entries()) {
            expect(await contentsOf(id, at)).toEqual(new Uint8Array(bytes));
          }
        },
      ),
      few,
    );
  });

  it("can't be filled or taken back by anyone else", async () => {
    await fc.assert(
      fc.asyncProperty(asking, asking, file, async (mine, other, sent) => {
        fc.pre(mine.app !== other.app || mine.person !== other.person);
        const { id } = await open(mine, [sent]);
        const { bytes } = sent;
        expect((await put(other, id, 0, bytes)).status).toBe(404);
        // It is told nothing about what others have.
        expect(await revoke(other, id)).toEqual(done);
        expect((await put(mine, id, 0, bytes)).status).toBe(204);

        expect(await revoke(mine, id)).toEqual(done);
        expect(await contentsOf(id, 0)).toBeNull();
        expect(await count("transfer", "id", id)).toBe(0);
        expect((await put(mine, id, 0, bytes)).status).toBe(404);
      }),
      few,
    );
  });

  it("have the size that was said, and a place that was asked for", async () => {
    await fc.assert(
      fc.asyncProperty(
        asking,
        file,
        fc.uint8Array({ minLength: 1, maxLength: 80 }),
        fc.integer({ min: 1, max: 99 }),
        async (who, sent, bytes, position) => {
          fc.pre(bytes.length !== sent.bytes.length);
          const { id } = await open(who, [sent]);
          expect((await put(who, id, 0, bytes)).status).toBe(422);
          expect(await contentsOf(id, 0)).toBeNull();
          const past = await put(who, id, position, sent.bytes);
          expect(past.status).toBe(404);
        },
      ),
      few,
    );
  });

  it("are refused when there are none, too many or too large", async () => {
    const wrong: fc.Arbitrary<readonly NewFile[]> = fc.oneof(
      fc.constant([]),
      fc
        .integer({ min: 51, max: 60 })
        .map((length) =>
          Array.from<NewFile>({ length }).fill({ name: "a", size: 1 }),
        ),
      fc
        .constantFrom(0, -1, 1.5, MaxFileBytes + 1)
        .map((size) => [{ name: "a", size }]),
      fc.constant([{ name: "", size: 1 }]),
    );
    await fc.assert(
      fc.asyncProperty(asking, wrong, async (who, files) => {
        const answer = await reserve(who, files);
        expect(Result.isFailure(answer) && answer.failure).toBeInstanceOf(
          AppAway,
        );
      }),
      few,
    );
  });

  it("have to fit with the others in the plan of this person", async () => {
    const sizes = fc.array(fc.integer({ min: 1, max: 100 }), {
      minLength: 1,
      maxLength: 6,
    });
    await fc.assert(
      fc.asyncProperty(asking, sizes, fc.nat(300), async (who, sizes, most) => {
        let used = 0;
        for (const size of sizes) {
          const answer = await reserve(who, [{ name: "a.raf", size }], "", {
            mostFor: () => Effect.succeed(most),
          });
          const fits = used + size <= most;
          if (fits) expect(Result.isSuccess(answer)).toBe(true);
          else expect(answer).toEqual(Result.fail(new NoRoom()));
          if (fits) used += size;
        }
      }),
      few,
    );
  });

  it("are refused by name when everyone together has no more room", async () => {
    await fc.assert(
      fc.asyncProperty(asking, async (who) => {
        const answer = await reserve(who, [{ name: "a.raf", size: 1 }], "", {
          mostOfAll: Effect.succeed(0),
        });
        expect(answer).toEqual(Result.fail(new StudioFull()));
      }),
      few,
    );
  });

  it("wait when this person sent too many just now, and nothing is kept", async () => {
    await fc.assert(
      fc.asyncProperty(asking, file, async (who, { name }) => {
        const answer = await reserve(who, [{ name, size: 1 }], "", {
          isTooFast: () => Effect.succeed(true),
        });
        expect(answer).toEqual(Result.fail(new TooFast()));
        const sent = await platform.env.DB.prepare(
          `select count(*) as count from transfer where user_id in
             (select user_id from account where account_id = ?)`,
        )
          .bind(who.person)
          .first("count");
        expect(sent).toBe(0);
      }),
      few,
    );
  });
});

describe("a link that an app opens with an id of its own", () => {
  const linkId = fc.stringMatching(/^[a-z0-9]{20}$/);

  it("goes on from where the first time stopped, for the same files", async () => {
    const known = new Set<string>();
    await fc.assert(
      fc.asyncProperty(
        ...[asking, linkId, fc.array(file, { minLength: 1, maxLength: 5 })],
        fc.array(fc.nat(4)),
        async (who, id, files, sent) => {
          fc.pre(!known.has(id));
          known.add(id);
          const named = files.map(({ name, bytes }) => ({
            name,
            size: bytes.length,
          }));
          const again = (files: readonly NewFile[], asker: Asking = who) =>
            ask(asker, (transfert) => transfert.open({ id, title: "", files }));
          const first = Result.getOrThrow(await again(named));
          expect(first).toMatchObject({ id, arrived: [] });
          const there = [...new Set(sent)].filter((at) => at < files.length);
          for (const at of there) await put(who, id, at, files[at]!.bytes);
          expect(await again(named)).toEqual(
            Result.succeed({ ...first, arrived: there.sort() }),
          );
          const taken = Result.fail(new OtherFiles());
          const elsewhere = { app: "another", person: who.person };
          expect(await again([...named, { name: "a", size: 1 }])).toEqual(
            taken,
          );
          expect(await again(named, elsewhere)).toEqual(taken);
        },
      ),
      few,
    );
  });

  it("is filled by a browser with its key, which opens no other", async () => {
    await fc.assert(
      fc.asyncProperty(asking, asking, file, async (who, other, sent) => {
        const mine = await open(who, [sent]);
        const theirs = await open(other, [sent]);
        const send = (id: string, key: string) =>
          receiveFile(
            new Request(fileUrl(Site, id, 0), {
              method: "PUT",
              headers: { authorization: `Bearer ${key}` },
              body: new Uint8Array(sent.bytes),
            }),
            optionsWith({}),
          );
        expect((await send(theirs.id, mine.uploadKey)).status).toBe(401);
        const answer = await send(mine.id, mine.uploadKey);
        expect(answer.status).toBe(204);
        expect(answer.headers.get("access-control-allow-origin")).toBe("*");
        expect(await contentsOf(mine.id, 0)).toEqual(
          new Uint8Array(sent.bytes),
        );
        expect(await contentsOf(theirs.id, 0)).toBeNull();
        await revoke(who, mine.id);
        expect((await send(mine.id, mine.uploadKey)).status).toBe(404);
      }),
      few,
    );
  });

  it("is emailed by this app only, and says how it went", async () => {
    await fc.assert(
      fc.asyncProperty(asking, asking, file, async (who, other, sent) => {
        fc.pre(who.app !== other.app || who.person !== other.person);
        const { id } = await open(who, [sent]);
        const { addresses } = addressesIn("aya@example.com, tom@example.com");
        const email = (asker: Asking) =>
          ask(asker, (transfert) =>
            transfert.email({ id, addresses, language: "ja" }),
          );
        expect(await email(who)).toEqual(
          Result.succeed(
            addresses.map((email) => ({ email, outcome: "unreachable" })),
          ),
        );
        expect(await email(other)).toEqual(Result.fail(new LinkGone()));
      }),
      few,
    );
  });
});

describe("the person that an app sends for", () => {
  it("is made once, however many requests come at once", async () => {
    await fc.assert(
      fc.asyncProperty(asking, file, async (who, sent) => {
        await Promise.all([1, 2, 3].map(() => open(who, [sent])));
        const email = `${who.person}@example.com`;
        expect(await count("user", "email", email)).toBe(1);
      }),
      few,
    );
  });

  it("is the one who has that address here", async () => {
    await fc.assert(
      fc.asyncProperty(asking, file, async (who, sent) => {
        const id = crypto.randomUUID();
        await platform.env.DB.prepare(
          "insert into user (id, name, email, email_verified, created_at, updated_at) values (?, ?, ?, 1, 0, 0)",
        )
          .bind(id, id, `${who.person}@example.com`)
          .run();
        await open(who, [sent]);
        expect(await count("transfer", "user_id", id)).toBe(1);
      }),
      few,
    );
  });

  it("is nobody unless Accounts says who, and checked the address", async () => {
    const profile = fc.constantFrom<(person: string) => ProfileType | null>(
      () => null,
      (person) => ({ ...profileFor(person), email_verified: false }),
      (person) => ({ ...profileFor(person), sub: `${person}x` }),
    );
    await fc.assert(
      fc.asyncProperty(asking, profile, async (who, says) => {
        const answer = await reserve(who, [{ name: "a", size: 1 }], "", {
          profileOf: ({ subject }) => Promise.resolve(says(subject)),
        });
        expect(answer).toEqual(refused);
        const email = `${who.person}@example.com`;
        expect(await count("user", "email", email)).toBe(0);
      }),
      few,
    );
  });

  it("is nobody without a token, whatever is asked", async () => {
    const id = "a".repeat(20);
    const nobody = { app: "", person: "" };
    expect(await reserve(nobody, [{ name: "a", size: 1 }])).toEqual(refused);
    expect(await revoke(nobody, id)).toEqual(refused);
    expect((await put(nobody, id, 0, new Uint8Array(1))).status).toBe(401);
  });
});
