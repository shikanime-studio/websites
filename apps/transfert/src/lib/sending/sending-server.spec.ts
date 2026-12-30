import type { Caller } from "@shikanime-studio/app/access/caller";
import type { Schema } from "../../schema";
import type { ProfileType } from "./person";
import type { SendingOptions } from "./sending-server";
import { readdirSync, readFileSync } from "node:fs";
import {
  fileUrl,
  MaxFileBytes,
  OpenedTransfer,
} from "@shikanime-studio/app/access/transfer";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Schema as S } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { plenty } from "../drive/drive-fixture";
import { sendingHttp } from "./sending-server";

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
  const [app = "", subject = ""] = token.split(" ");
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

function ask(
  { app, person }: Asking,
  [method, path, body]: [string, string, (BodyInit | object)?],
  options: Partial<SendingOptions> = {},
): Promise<Response> {
  const isJson = method === "POST";
  const request = new Request(new URL(path, Site), {
    method,
    headers: {
      authorization: `${app} ${person}`,
      ...(isJson ? { "content-type": "application/json" } : {}),
    },
    body:
      body instanceof Uint8Array
        ? new Uint8Array(body)
        : body
          ? JSON.stringify(body)
          : null,
  });
  return sendingHttp(request, {
    db: drizzle<Schema>(platform.env.DB),
    bucket: platform.env.BUCKET,
    ...plenty,
    callerOf,
    profileOf: ({ subject }) => Promise.resolve(profileFor(subject)),
    sized: async (body, size) => {
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      if (bytes.length !== size) throw new Error("Not that many bytes");
      return bytes;
    },
    ...options,
  });
}

const readOpened = S.decodeUnknownSync(OpenedTransfer);
const open = async (who: Asking, files: Sent[], title = "") => {
  const answer = await ask(who, [
    "POST",
    "/api/sending/transfers",
    {
      title,
      files: files.map(({ name, bytes }) => ({ name, size: bytes.length })),
    },
  ]);
  expect(answer.status).toBe(200);
  return readOpened(await answer.json());
};
const revoke = (who: Asking, id: string) =>
  ask(who, ["DELETE", `/api/sending/transfers/${id}`]);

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
            const put = await ask(who, ["PUT", fileUrl(Site, id, at), bytes]);
            expect(put.status).toBe(204);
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
        const put: [string, string, Uint8Array<ArrayBuffer>] = [
          "PUT",
          fileUrl(Site, id, 0),
          new Uint8Array(sent.bytes),
        ];
        expect((await ask(other, put)).status).toBe(404);
        // It is told nothing about what others have.
        expect((await revoke(other, id)).status).toBe(204);
        expect((await ask(mine, put)).status).toBe(204);

        expect((await revoke(mine, id)).status).toBe(204);
        expect(await contentsOf(id, 0)).toBeNull();
        expect(await count("transfer", "id", id)).toBe(0);
        expect((await ask(mine, put)).status).toBe(404);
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
          const wrong = await ask(who, ["PUT", fileUrl(Site, id, 0), bytes]);
          expect(wrong.status).toBe(422);
          expect(await contentsOf(id, 0)).toBeNull();
          const past = fileUrl(Site, id, position);
          expect((await ask(who, ["PUT", past, sent.bytes])).status).toBe(404);
        },
      ),
      few,
    );
  });

  it("are refused when there are none, too many or too large", async () => {
    const wrong = fc.oneof(
      fc.constant([]),
      fc
        .integer({ min: 51, max: 60 })
        .map((length) => Array.from({ length }).fill({ name: "a", size: 1 })),
      fc
        .constantFrom(0, -1, 1.5, MaxFileBytes + 1)
        .map((size) => [{ name: "a", size }]),
      fc.constant([{ name: "", size: 1 }]),
    );
    await fc.assert(
      fc.asyncProperty(asking, wrong, async (who, files) => {
        const answer = await ask(who, [
          "POST",
          "/api/sending/transfers",
          { title: "", files },
        ]);
        expect(answer.status).toBe(400);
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
          const answer = await ask(
            who,
            [
              "POST",
              "/api/sending/transfers",
              { title: "", files: [{ name: "a.raf", size }] },
            ],
            { mostFor: () => Effect.succeed(most) },
          );
          const fits = used + size <= most;
          expect(answer.status).toBe(fits ? 200 : 507);
          if (fits) used += size;
        }
      }),
      few,
    );
  });

  it("wait when this person sent too many just now, and nothing is kept", async () => {
    await fc.assert(
      fc.asyncProperty(asking, file, async (who, { name }) => {
        const answer = await ask(
          who,
          [
            "POST",
            "/api/sending/transfers",
            { title: "", files: [{ name, size: 1 }] },
          ],
          { isTooFast: () => Effect.succeed(true) },
        );
        expect(answer.status).toBe(429);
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
        const answer = await ask(
          who,
          [
            "POST",
            "/api/sending/transfers",
            { title: "", files: [{ name: "a", size: 1 }] },
          ],
          { profileOf: ({ subject }) => Promise.resolve(says(subject)) },
        );
        expect(answer.status).toBe(401);
        const email = `${who.person}@example.com`;
        expect(await count("user", "email", email)).toBe(0);
      }),
      few,
    );
  });

  it("is nobody without a token, whatever is asked", async () => {
    const id = "a".repeat(20);
    const requests: Array<[string, string, object?]> = [
      ["POST", "/api/sending/transfers", { title: "", files: [] }],
      ["DELETE", `/api/sending/transfers/${id}`],
      ["PUT", fileUrl(Site, id, 0), new Uint8Array(1)],
    ];
    for (const request of requests) {
      const answer = await ask({ app: "", person: "" }, request);
      expect([400, 401]).toContain(answer.status);
    }
    const good = { title: "", files: [{ name: "a", size: 1 }] };
    const answer = await ask({ app: "", person: "" }, [
      "POST",
      "/api/sending/transfers",
      good,
    ]);
    expect(answer.status).toBe(401);
  });
});
