import type { NewRequest } from "@shikanime-studio/transfert-sdk/requests";
// @vitest-environment node
import type { Schema } from "../../schema";
import type { Platform } from "../drive/drive-fixture";
import type { SendingOptions } from "../sending/sending-server";
import type { RequestsOptions } from "./requests-server";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import {
  RequestGone,
  RequestRpcs,
  requestsPath,
} from "@shikanime-studio/transfert-sdk/requests";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import { fileUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Layer, Redacted, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { plenty, startPlatform } from "../drive/drive-fixture";
import { receiveFile } from "../sending/sending-server";
import { findTransfer, takeTransfer } from "../transfer-store";
import { newTransferId } from "../transfert";
import { answerRequests } from "./requests-server";

// Each request goes to a real database.
vi.setConfig({ testTimeout: 120_000 });
const few = { numRuns: 15 };

const Site = "https://transfert.test";
let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const storeOf = () => ({
  db: drizzle<Schema>(platform.env.DB),
  bucket: platform.env.BUCKET,
  secret: Redacted.make("a secret"),
  ...plenty,
});

let people = 0;
async function newPerson(name = "Someone") {
  const id = `asker-${String(people++)}`;
  const email = `${id}@transfert.test`;
  await platform.env.DB.prepare(
    "insert into user (id, name, email, email_verified, created_at, updated_at) values (?, ?, ?, 1, 0, 0)",
  )
    .bind(id, name, email)
    .run();
  return { id, name, email, image: null };
}
type Person = Awaited<ReturnType<typeof newPerson>>;

const signedIn = (person: Person | null) =>
  Layer.succeed(SignedIn, (answer) =>
    person
      ? Effect.provideService(answer, CurrentUser, person)
      : Effect.fail(new NotSignedIn()),
  );

/** The page of someone, or of a stranger, and what the server told people. */
function pageOf(person: Person | null, options: Partial<RequestsOptions> = {}) {
  const told: (readonly string[])[] = [];
  const send: typeof fetch = (input, init) =>
    answerRequests(new Request(input, init), {
      ...storeOf(),
      identity: signedIn(person),
      address: "",
      tell: (people, { path }) => told.push([...people, path]),
      ...options,
    });
  const ask = <A, E>(
    use: Parameters<
      typeof askApp<
        typeof RequestRpcs extends { requests: ReadonlyMap<string, infer R> }
          ? R
          : never,
        A,
        E
      >
    >[2],
  ) =>
    Effect.runPromise(
      Effect.result(
        askApp(
          RequestRpcs,
          { url: `${Site}${requestsPath}`, within: "1 minute" },
          use,
        ).pipe(Effect.provideService(FetchHttpClient.Fetch, send)),
      ),
    );
  return { told, ask };
}

const put = (id: string, at: number, key: string, body: string) =>
  receiveFile(
    new Request(fileUrl(Site, id, at), {
      method: "PUT",
      headers: { authorization: `Bearer ${key}` },
      body,
    }),
    {
      ...storeOf(),
      callerOf: () => Promise.resolve(null),
      profileOf: () => Promise.resolve(null),
      site: Site,
      mailer: Layer.empty,
      sized: async (body, size) => {
        const bytes = new Uint8Array(await new Response(body).arrayBuffer());
        if (bytes.length !== size) throw new Error("Not the size");
        return bytes;
      },
    } satisfies SendingOptions,
  );

const text = fc
  .string({ minLength: 1, maxLength: 60 })
  .filter((text) => text.trim() !== "");
const id = fc
  .uint8Array({ minLength: 10, maxLength: 10 })
  .map((bytes) => newTransferId(() => bytes));
const asking = fc.record({
  title: text,
  message: fc.string({ maxLength: 60 }),
  days: fc.constantFrom(...LifetimesInDays),
});
const contents = fc.array(fc.stringMatching(/^[a-z]{1,40}$/), {
  minLength: 1,
  maxLength: 4,
});
const filesOf = (contents: readonly string[]) =>
  contents.map((body, at) => ({
    name: `${String(at)}.txt`,
    size: body.length,
  }));

/** What they answered, or the test ends here. */
const got = <A, E>(result: Result.Result<A, E>): A => Result.getOrThrow(result);

const usual = { title: "Photos", message: "", days: 7 as const };

async function newRequest(
  asker: Person,
  asked: (typeof NewRequest)["Type"] = usual,
) {
  const { ask } = pageOf(asker);
  return got(await ask((server) => server.make(asked))).id;
}

describe("a request for files", () => {
  it("takes them from a stranger, and hands them over once they are all there", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[asking, text, fc.string({ maxLength: 60 }), id, contents],
        async (asked, from, message, id, contents) => {
          const asker = await newPerson("Ana");
          const mine = pageOf(asker);
          const request = await newRequest(asker, asked);
          const stranger = pageOf(null);
          expect(
            await stranger.ask((server) => server.look({ id: request })),
          ).toEqual(
            Result.succeed({
              id: request,
              from: "Ana",
              title: asked.title,
              message: asked.message,
              expiresAt: expect.any(Number),
            }),
          );

          const files = filesOf(contents);
          const { uploadKey } = got(
            await stranger.ask((server) =>
              server.answer({ request, id, from, message, files }),
            ),
          );
          const finish = { id, uploadKey };
          const received = async () =>
            got(await mine.ask((server) => server.mine()));
          for (const [at, body] of contents.entries()) {
            // Nothing is shown, nor told, before the last of them.
            expect(
              await stranger.ask((server) => server.finish(finish)),
            ).toEqual(Result.fail(new LinkGone()));
            expect((await received()).received).toEqual([]);
            expect((await put(id, at, uploadKey, body)).status).toBe(204);
          }
          expect(stranger.told).toEqual([]);
          got(await stranger.ask((server) => server.finish(finish)));
          got(await stranger.ask((server) => server.finish(finish)));
          expect(stranger.told).toEqual([[asker.id, `/t/${id}`]]);

          const { requests, received: rows } = await received();
          expect(requests.map(({ answerCount }) => answerCount)).toEqual([1]);
          expect(rows).toEqual([
            {
              ...{ id, from, title: asked.title },
              fileCount: contents.length,
              sizeBytes: contents.join("").length,
              expiresAt: expect.any(Number),
            },
          ]);
          // It stays as it was handed over.
          const [first = ""] = contents;
          expect((await put(id, 0, uploadKey, first)).status).toBe(404);
        },
      ),
      few,
    );
  });

  it("reaches no other link of who asks", async () => {
    await fc.assert(
      fc.asyncProperty(
        id,
        contents,
        fc.boolean(),
        async (id, contents, isApp) => {
          const asker = await newPerson();
          const store = storeOf();
          const files = filesOf(contents);
          await takeTransfer(store, asker.id, {
            id,
            files: files.map(({ name, size }) => ({ filename: name, size })),
            sentWith: isApp ? "fade" : null,
            ...{ most: 1000, mostOfAll: 1000 ** 4 },
          });
          const [one, other] = [
            await newRequest(asker),
            await newRequest(asker),
          ];
          const { ask } = pageOf(null);
          const answer = (request: string, id: string) =>
            ask((server) =>
              server.answer({ request, id, from: "x", message: "", files }),
            );
          expect(await answer(one, id)).toEqual(Result.fail(new OtherFiles()));
          // Nor what came by another request.
          const own = [...id].reverse().join("");
          fc.pre(own !== id);
          got(await answer(one, own));
          expect(await answer(other, own)).toEqual(
            Result.fail(new OtherFiles()),
          );
          got(await answer(one, own));
          const link = await findTransfer(store.db, id);
          expect(link?.received).toBeNull();
        },
      ),
      few,
    );
  });

  it("is over when it is closed, and what was sent for it stays", async () => {
    await fc.assert(
      fc.asyncProperty(id, contents, async (id, contents) => {
        const [asker, other] = [await newPerson(), await newPerson()];
        const request = await newRequest(asker);
        const stranger = pageOf(null);
        const files = filesOf(contents);
        const said = { request, from: "x", message: "", files };
        const { uploadKey } = got(
          await stranger.ask((server) => server.answer({ ...said, id })),
        );
        // Nobody else closes it, nor sees it.
        const { ask } = pageOf(other);
        got(await ask((server) => server.close({ id: request })));
        expect(got(await ask((server) => server.mine()))).toEqual({
          requests: [],
          received: [],
        });
        got(await stranger.ask((server) => server.look({ id: request })));

        const mine = pageOf(asker);
        got(await mine.ask((server) => server.close({ id: request })));
        const gone = Result.fail(new RequestGone());
        expect(
          await stranger.ask((server) => server.look({ id: request })),
        ).toEqual(gone);
        expect(
          await stranger.ask((server) => server.answer({ ...said, id })),
        ).toEqual(gone);
        // Who was in the middle of it can end it.
        for (const [at, body] of contents.entries()) {
          expect((await put(id, at, uploadKey, body)).status).toBe(204);
        }
        got(await stranger.ask((server) => server.finish({ id, uploadKey })));
        const { received, requests } = got(
          await mine.ask((server) => server.mine()),
        );
        expect(requests).toEqual([]);
        expect(received.map(({ id }) => id)).toEqual([id]);
      }),
      few,
    );
  });

  it("takes what fits in the plan of who asks, and not too much at once", async () => {
    await fc.assert(
      fc.asyncProperty(id, contents, fc.nat(80), async (id, contents, most) => {
        const request = await newRequest(await newPerson());
        const files = filesOf(contents);
        const size = files.reduce((sum, { size }) => sum + size, 0);
        const said = { request, id, from: "x", message: "", files };
        const fast = pageOf(null, { isTooFast: () => Effect.succeed(true) });
        expect(await fast.ask((server) => server.answer(said))).toEqual(
          Result.fail(new TooFast()),
        );
        // What others send takes the same room as all else.
        const full = pageOf(null, { mostOfAll: Effect.succeed(0) });
        expect(await full.ask((server) => server.answer(said))).toEqual(
          Result.fail(new StudioFull()),
        );
        const tight = pageOf(null, { mostFor: () => Effect.succeed(most) });
        const answer = await tight.ask((server) => server.answer(said));
        expect(Result.isSuccess(answer) ? null : answer).toEqual(
          size <= most ? null : Result.fail(new NoRoom()),
        );
      }),
      few,
    );
  });

  it("is made, listed and closed by who is signed in alone, and ended with its key", async () => {
    const { ask } = pageOf(null);
    const asked = usual;
    const out = Result.fail(new NotSignedIn());
    expect(await ask((server) => server.make(asked))).toEqual(out);
    expect(await ask((server) => server.mine())).toEqual(out);
    await fc.assert(
      fc.asyncProperty(
        id,
        fc.stringMatching(/^[0-9a-f]{0,70}$/),
        async (id, uploadKey) => {
          expect(await ask((server) => server.close({ id }))).toEqual(out);
          expect(
            await ask((server) => server.finish({ id, uploadKey })),
          ).toEqual(Result.fail(new LinkGone()));
        },
      ),
      few,
    );
  });
});
