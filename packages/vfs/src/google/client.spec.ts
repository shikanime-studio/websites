import type { WriteError } from "../errors";
import type { Vfs } from "../vfs";
import type { Fault, GoogleServer } from "./server-fixture";
import { Effect, Fiber, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Denied } from "../errors";
import { describeLaws } from "../laws-fixture";
import { contentsOf } from "../vfs";
import { makeGoogle } from "./client";
import { quoted } from "./contract";
import { makeGoogleServer } from "./server-fixture";

type Place = typeof Vfs.Service;

/** Parts of a few bytes, so that a small file takes many. */
const connect = (server: GoogleServer, partSize = 16) =>
  makeGoogle({ token: Effect.succeed("token"), partSize }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.provideService(FetchHttpClient.Fetch, server.fetch),
  );

/** Runs it with a clock that does not make anyone wait. */
const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(effect);
      while (fiber.pollUnsafe() === undefined) {
        yield* TestClock.adjust("10 seconds");
        yield* Effect.promise(() => new Promise((next) => setTimeout(next)));
      }
      return yield* Fiber.join(fiber);
    }).pipe(Effect.provide(TestClock.layer())),
  );

const create = (place: Place, name: string, bytes: Uint8Array<ArrayBuffer>) =>
  place.create({
    ...{ folder: place.root, name },
    ...contentsOf(new Blob([bytes])),
  });
const bytesOf = (place: Place, id: string) =>
  Effect.map(Stream.runCollect(place.read(id)), (chunks) =>
    chunks.flatMap((chunk) => [...chunk]),
  );

describeLaws(
  "files in Google Drive",
  Effect.suspend(() => connect(makeGoogleServer({ grain: 16 }))),
);

describe("an upload to Google Drive", () => {
  const faults = fc.array(
    fc.constantFrom<Fault>("none", "lost", "half", "unanswered", "busy"),
    { maxLength: 4 },
  );
  const bytes = fc.uint8Array({ maxLength: 100 }).map((all) => all.slice());

  it("ends with every byte once, however the network fails", async () => {
    await fc.assert(
      fc.property(bytes, faults, (all, faults) =>
        run(
          Effect.gen(function* () {
            const server = makeGoogleServer();
            const place = yield* connect(server);
            server.faults.push(...faults);
            const { id, size } = yield* create(place, "a", all);
            expect(size).toBe(all.length);
            expect(yield* bytesOf(place, id)).toEqual([...all]);
            expect(server.names()).toEqual(["a"]);
          }),
        ),
      ),
    );
  });

  it("gives up in the end, and leaves nothing", () =>
    run(
      Effect.gen(function* () {
        const server = makeGoogleServer();
        const place = yield* connect(server);
        const lost: Fault[] = Array.from({length: 50}).fill("lost");
        server.faults.push(...lost);
        const error = yield* Effect.flip(create(place, "a", Uint8Array.of(1)));
        expect(error._tag).toBe("Unavailable");
        expect(server.names()).toEqual([]);
      }),
    ));
});

describe("google Drive", () => {
  it("lets the first of two files of one name stay", () =>
    run(
      Effect.forEach(["file", "folder"] as const, (kind) =>
        Effect.gen(function* () {
          const server = makeGoogleServer();
          const place = yield* connect(server);
          let theirs = "";
          server.beforeMade = () => {
            theirs = server.put("a", Uint8Array.of(2));
          };
          const made: Effect.Effect<unknown, WriteError> =
            kind === "file"
              ? create(place, "a", Uint8Array.of(1))
              : place.makeFolder(place.root, "a");
          expect((yield* Effect.flip(made))._tag).toBe("NameTaken");
          const [entry, ...others] = yield* place.list(place.root);
          expect(entry?.id).toBe(theirs);
          expect(others).toEqual([]);
        }),
      ),
    ));

  it("tells names apart by their capitals", () =>
    run(
      Effect.gen(function* () {
        const place = yield* connect(makeGoogleServer());
        yield* create(place, "DSC1.jpg", Uint8Array.of(1));
        const { name } = yield* create(place, "dsc1.JPG", Uint8Array.of(1));
        expect(name).toBe("dsc1.JPG");
      }),
    ));

  it("leaves out documents, which have no bytes", () =>
    run(
      Effect.gen(function* () {
        const server = makeGoogleServer();
        const place = yield* connect(server);
        const type = "application/vnd.google-apps.document";
        const id = server.put("Notes", undefined, type);
        expect(yield* place.list(place.root)).toEqual([]);
        expect((yield* Effect.flip(place.stat(id)))._tag).toBe("NotFound");
      }),
    ));

  it("says why it refuses", () =>
    run(
      Effect.gen(function* () {
        const server = makeGoogleServer({ room: 2 });
        const place = yield* connect(server);
        const full = yield* Effect.flip(
          create(place, "a", Uint8Array.of(1, 2, 3)),
        );
        expect(full._tag).toBe("Full");
        for (const [status, reason, tag] of [
          [401, "authError", "Denied"],
          [403, "insufficientFilePermissions", "Denied"],
          [403, "userRateLimitExceeded", "Unavailable"],
          [429, "rateLimitExceeded", "Unavailable"],
          [500, "backendError", "Unavailable"],
        ] as const) {
          server.refuse = { status, reason };
          const error = yield* Effect.flip(place.list(place.root));
          expect(error._tag).toBe(tag);
        }
      }),
    ));

  it("asks Google for nothing without a token", () =>
    run(
      Effect.gen(function* () {
        const place = yield* makeGoogle({
          token: Effect.fail(new Denied()),
        }).pipe(
          Effect.provide(FetchHttpClient.layer),
          Effect.provideService(FetchHttpClient.Fetch, () => {
            throw new Error("Asked");
          }),
        );
        const error = yield* Effect.flip(place.list(place.root));
        expect(error._tag).toBe("Denied");
      }),
    ));
});

describe("quoted", () => {
  it("lets no text out of its quotes", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        const inside = quoted(text).slice(1, -1);
        expect(inside.replace(/\\./gs, "")).not.toMatch(/['\\]/);
        expect(inside.replace(/\\(.)/gs, "$1")).toBe(text);
      }),
    );
  });
});
