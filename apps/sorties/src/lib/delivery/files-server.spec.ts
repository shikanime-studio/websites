// @vitest-environment node
import type { Caller } from "@shikanime-studio/sdk/caller";
import type { SentFile } from "@shikanime-studio/transfert-sdk/transfer";
import { Database } from "@shikanime-studio/platform";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import {
  NotAllowed,
  NotConnected,
  SortieNotFound,
} from "@shikanime-studio/sorties-sdk/contract";
import * as Files from "@shikanime-studio/sorties-sdk/files";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { Teller } from "../news/news";
import { FILES_HASH } from "../sortie/sharing";
import { answerFiles } from "./files-server";
import { Transfert } from "./transfert";

const now = new Date(0);
const dates = { createdAt: now, updatedAt: now };
const DAY = 24 * 60 * 60 * 1000;
const few = { numRuns: 25 };

/** `ana` runs the sorties, `bo` joined them, and `chi` is on none. */
const people = ["ana", "bo", "chi"] as const;
const onIt = fc.constantFrom("ana", "bo");
const inAccounts = (person: string) => `${person}-in-accounts`;
const tokenOf = (at: number) => String(at).padStart(24, "0");

const transferId = fc.stringMatching(/^[a-z0-9]{20}$/);
const files = fc.array(
  fc.record({
    name: fc.string({ minLength: 1, maxLength: 20 }),
    size: fc.integer({ min: 1, max: 1_000_000 }),
  }),
  { minLength: 1, maxLength: 4 },
);
type Sent = ReadonlyArray<(typeof SentFile)["Type"]>;

/** Days from today, at which there are sorties. Null has no date. */
const days = fc.array(fc.option(fc.integer({ min: -400, max: 400 })), {
  minLength: 2,
  maxLength: 8,
});
const localDate = (day: number) =>
  new Date(Date.now() + day * DAY).toISOString().slice(0, 10);

/** Sorties on these days, and an app that asks it. */
async function studio(
  on: ReadonlyArray<number | null>,
  { isConnected = true } = {},
) {
  const db = openDatabase();
  for (const id of people) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    });
    const providers = [
      "accounts",
      ...(isConnected ? [accessProviderOf("transfert")] : []),
    ];
    for (const providerId of providers) {
      await db.insert(schema.accounts).values({
        id: `${providerId}-${id}`,
        accountId: inAccounts(id),
        providerId,
        userId: id,
        ...dates,
      });
    }
  }
  for (const [at, day] of on.entries()) {
    const sortieId = `s${at}`;
    await db.insert(schema.sorties).values({
      id: sortieId,
      title: `Sortie ${at}`,
      ledBy: "ana",
      requestedBy: "ana",
      shareToken: tokenOf(at),
      startsLocal: day === null ? null : localDate(day),
      ...dates,
    });
    await db
      .insert(schema.sortieAttendees)
      .values({ sortieId, userId: "bo", createdAt: now });
  }

  const links = new Map<string, { title: string; files: Sent }>();
  /** Who was told, each time. */
  const told: Array<readonly string[]> = [];
  const services = Layer.mergeAll(
    Layer.succeed(Database.Database, db),
    Layer.succeed(Teller, (to) =>
      Effect.sync(() => {
        told.push(to);
      }),
    ),
    Layer.succeed(Transfert, {
      open: (_, { id = "", title, files: sent }) =>
        Effect.sync(() => {
          links.set(id, { title, files: sent });
          return {
            id,
            expiresAt: Date.now() + DAY,
            uploadKey: `key of ${id}`,
            arrived: [],
          };
        }),
      fill: () => Effect.void,
      revoke: () => Effect.void,
    }),
  );
  /** Asks as another app, in the name of this person of Accounts. */
  const as =
    (subject: string | null) =>
    <A, E>(ask: (sorties: Files.Files["Service"]) => Effect.Effect<A, E>) => {
      const caller: Caller | null =
        subject === null ? null : { app: "fade", subject, token: "token" };
      return Effect.flatMap(Files.Files, ask).pipe(
        Effect.provide(Files.layer({ site: "https://sorties.test" })),
        Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
          answerFiles(new Request(input, init), {
            callerOf: () => Effect.succeed(caller),
            services,
          }),
        ),
        Effect.result,
        Effect.runPromise,
      );
    };
  return { as, db, links, told };
}

const token = "token";

describe("the sorties that another app can send to", () => {
  it("are all that the person is on, the nearest to today first", async () => {
    await fc.assert(
      fc.asyncProperty(days, onIt, async (on, who) => {
        const { as } = await studio(on);
        const list = Result.getOrThrow(
          await as(inAccounts(who))((sorties) => sorties.list({ token })),
        );
        const shown = list.map((each) => each.token);
        expect(shown.toSorted()).toEqual(on.map((_, at) => tokenOf(at)));
        const far = list.map(({ startsLocal }) =>
          startsLocal === null
            ? Number.POSITIVE_INFINITY
            : Math.abs(Date.parse(startsLocal) - Date.now()),
        );
        expect(far).toEqual(far.toSorted((a, b) => (a < b ? -1 : 1)));
      }),
      few,
    );
  });

  it("are none for who is on none, or never came", async () => {
    const { as } = await studio([0, null]);
    for (const who of [inAccounts("chi"), "nobody"]) {
      expect(await as(who)((sorties) => sorties.list({ token }))).toEqual(
        Result.succeed([]),
      );
    }
  });
});

describe("files from another app", () => {
  it("get one link however often it is asked, and are told once", async () => {
    await fc.assert(
      fc.asyncProperty(
        onIt,
        transferId,
        files,
        fc.integer({ min: 1, max: 3 }),
        async (who, transfer, sent, times) => {
          const { as, db, links, told } = await studio([0]);
          const ask = as(inAccounts(who));
          const deliveries = new Set<string>();
          for (let time = 0; time < times; time += 1) {
            const started = Result.getOrThrow(
              await ask((sorties) =>
                sorties.start({
                  token,
                  to: { token: tokenOf(0), transfer, files: sent },
                }),
              ),
            );
            expect(started).toMatchObject({
              id: transfer,
              uploadKey: `key of ${transfer}`,
            });
            deliveries.add(started.delivery);
          }
          expect(links).toEqual(
            new Map([[transfer, { title: "Sortie 0", files: sent }]]),
          );
          expect(told).toEqual([]);
          const [delivery = ""] = deliveries;
          expect(deliveries.size).toBe(1);
          for (let time = 0; time < times; time += 1) {
            Result.getOrThrow(
              await ask((sorties) => sorties.finish({ token, delivery })),
            );
          }
          expect(told).toEqual([[who === "ana" ? "bo" : "ana"]]);
          const rows = await db.select().from(schema.sortieDeliveries);
          expect(rows).toMatchObject([
            {
              transferId: transfer,
              sentBy: who,
              fileCount: sent.length,
              sizeBytes: sent.reduce((sum, { size }) => sum + size, 0),
            },
          ]);
          expect(rows[0]?.readyAt).not.toBeNull();
        },
      ),
      few,
    );
  });

  it("don't go where the person may not send them", async () => {
    await fc.assert(
      fc.asyncProperty(transferId, files, async (transfer, sent) => {
        const { as, links } = await studio([0, 1]);
        const start = (who: string, at: number) =>
          as(who)((sorties) =>
            sorties.start({
              token,
              to: { token: tokenOf(at), transfer, files: sent },
            }),
          );
        const refused = Result.fail(new NotAllowed());
        expect(await start(inAccounts("chi"), 0)).toEqual(refused);
        expect(await start("nobody", 0)).toEqual(refused);
        expect(await start(inAccounts("ana"), 9)).toEqual(
          Result.fail(new SortieNotFound()),
        );
        expect(links.size).toBe(0);

        const started = Result.getOrThrow(await start(inAccounts("ana"), 0));
        // The link of one sortie is not one of another.
        expect(await start(inAccounts("ana"), 1)).toEqual(refused);
        // Nobody else says that they are all there.
        expect(
          await as(inAccounts("bo"))((sorties) =>
            sorties.finish({ token, delivery: started.delivery }),
          ),
        ).toEqual(refused);
      }),
      few,
    );
  });

  it("wait until Sorties may send with Transfert", async () => {
    await fc.assert(
      fc.asyncProperty(transferId, files, async (transfer, sent) => {
        const { as, links } = await studio([0], { isConnected: false });
        expect(
          await as(inAccounts("ana"))((sorties) =>
            sorties.start({
              token,
              to: { token: tokenOf(0), transfer, files: sent },
            }),
          ),
        ).toEqual(Result.fail(new NotConnected()));
        expect(links.size).toBe(0);
      }),
      few,
    );
  });

  it("are allowed on the page of the sortie, at its files", () => {
    expect(Files.filesPath(tokenOf(0))).toBe(`/s/${tokenOf(0)}${FILES_HASH}`);
  });

  it("are refused from an app that nobody allowed", async () => {
    const { as } = await studio([0]);
    const refused = Result.fail(new NotAuthorized());
    const ask = as(null);
    expect(await ask((sorties) => sorties.list({ token }))).toEqual(refused);
    expect(
      await ask((sorties) => sorties.finish({ token, delivery: "any" })),
    ).toEqual(refused);
  });
});
