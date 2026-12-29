import type { Fault, GoogleServer } from "./server-fixture";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeGoogleContents } from "./contents";
import { Root } from "./contract";
import { makeGoogleServer } from "./server-fixture";

const connect = (server: GoogleServer) =>
  makeGoogleContents({ token: Effect.succeed("token"), fetch: server.fetch });

const bytes = fc.uint8Array({ maxLength: 64 }).map((all) => all.slice());
const name = fc.string({ minLength: 1 });
const bodyOf = (all: Uint8Array<ArrayBuffer>) => new Blob([all]).stream();
const outcome = <A>(effect: Effect.Effect<A, { readonly _tag: string }>) =>
  Effect.match(effect, {
    onSuccess: () => "done",
    onFailure: ({ _tag }) => _tag,
  });

describe("contents in Google Drive", () => {
  it("are there once, however often they are sent", async () => {
    const faults = fc.array(
      fc.constantFrom<Fault>("none", "lost", "unanswered", "busy"),
      { maxLength: 4 },
    );
    await fc.assert(
      fc.asyncProperty(name, bytes, faults, async (name, all, faults) => {
        const server = makeGoogleServer();
        const google = connect(server);
        await Effect.runPromise(
          Effect.gen(function* () {
            const folder = yield* google.makeFolder(Root, "Folder");
            const id = yield* google.newId;
            server.faults.push(...faults);
            const put = Effect.suspend(() =>
              google.put({
                ...{ id, folder, name },
                ...{ size: all.length, body: bodyOf(all) },
              }),
            );
            yield* Effect.retry(put, { times: faults.length });
            // As when an answer was lost on its way to who asked.
            yield* put;
            expect(server.names()).toEqual(["Folder", name].sort());
            expect((yield* google.room).used).toBe(all.length);
          }),
        );
      }),
    );
  });

  it("are read in any part, until they are in the bin", async () => {
    await fc.assert(
      fc.asyncProperty(
        bytes.filter(({ length }) => length > 0),
        fc.nat(63),
        fc.integer({ min: 1, max: 64 }),
        async (all, from, length) => {
          const offset = from % all.length;
          const server = makeGoogleServer();
          const google = connect(server);
          const id = server.put("a", all);
          await Effect.runPromise(
            Effect.gen(function* () {
              const part = { offset, length };
              const body = yield* google.read(id, part);
              const held = yield* Effect.promise(() =>
                new Response(body).bytes(),
              );
              expect([...held]).toEqual([
                ...all.slice(offset, offset + length),
              ]);
              expect(yield* google.isThere(id)).toBe(true);
              yield* google.discard(id);
              yield* google.discard(id);
              expect(yield* google.isThere(id)).toBe(false);
              expect(yield* outcome(google.read(id, part))).toBe("NotFound");
            }),
          );
        },
      ),
    );
  });

  it("don't go where there is no room", async () => {
    await fc.assert(
      fc.asyncProperty(bytes, fc.nat(64), async (all, room) => {
        const google = connect(makeGoogleServer({ room }));
        await Effect.runPromise(
          Effect.gen(function* () {
            const id = yield* google.newId;
            const put = google.put({
              ...{ id, folder: Root, name: "a" },
              ...{ size: all.length, body: bodyOf(all) },
            });
            expect(yield* outcome(put)).toBe(
              all.length > room ? "Full" : "done",
            );
            expect((yield* google.room).limit).toBe(room);
          }),
        );
      }),
    );
  });

  // Each is asked again a few times before it is given up.
  it.concurrent.each([401, 403, 500, 503])(
    "say that Google is away when it answers %i",
    async (status) => {
      const server = makeGoogleServer();
      const google = connect(server);
      const id = server.put("a", Uint8Array.of(1));
      server.refuse = { status, reason: "authError" };
      for (const asked of [
        google.read(id, { offset: 0, length: 1 }),
        google.isThere(id),
        google.discard(id),
      ]) {
        expect(await Effect.runPromise(outcome(asked))).toBe("Unavailable");
      }
    },
  );
});
