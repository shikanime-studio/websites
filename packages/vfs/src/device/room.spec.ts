import type { WebSocketLike } from "effect/socket/Socket";
import type { DataChannel } from "./channel";
import type { Device, DeviceId } from "./contract";
import type { Door, DoorState } from "./door";
import { Effect, Fiber, Option, Schema } from "effect";
import { RpcTest } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeMemory } from "../memory";
import { channelPair } from "../testings/channel";
import { answerDevice } from "./answer";
import { socketOf } from "./channel";
import { openDevice } from "./client";
import { DeviceAway, DeviceIdSchema, roomCalls } from "./contract";
import { keepDoor } from "./door";
import { Heartbeat, layerRoom } from "./room";

const readId = Schema.decodeUnknownSync(DeviceIdSchema);
const id = fc.stringMatching(/^[\w-]{1,12}$/).map(readId);
const name = fc.stringMatching(/^[a-z]{1,12}$/);
const offer = fc.string({ minLength: 1, maxLength: 100 });

const until = (isSo: () => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; !isSo(); tries += 1) {
      if (tries > 400) return yield* Effect.die("It never came to that");
      yield* Effect.sleep(5);
    }
  });

/** A room, and devices that open their door to it. */
const world = Effect.fnUntraced(function* (own?: Door["answer"]) {
  const place = yield* makeMemory;
  const sockets = new Map<DeviceId, WebSocketLike>();
  const devices = (): readonly Device[] =>
    Array.from(sockets.keys(), (id) => ({ id, name: `Browser ${id}` }));
  const room = yield* RpcTest.makeClient(roomCalls).pipe(
    Effect.provide(
      layerRoom({
        devices,
        socketOf: (id) =>
          Effect.sync(() => Option.fromUndefinedOr(sockets.get(id))),
      }),
    ),
  );

  const open = Effect.fnUntraced(function* (id: DeviceId) {
    const states: DoorState[] = [];
    const connect = () => {
      const { here, there } = channelPair();
      const socket = socketOf(there);
      sockets.set(id, socket);
      socket.addEventListener("close", () => {
        if (sockets.get(id) === socket) sockets.delete(id);
      });
      return socketOf(here);
    };
    const door = yield* Effect.forkScoped(
      keepDoor({
        ...{ connect, place, onState: (state) => states.push(state) },
        answer: own ?? ((offer) => Effect.succeed(`${id} hears ${offer}`)),
      }),
    );
    yield* until(() => states.at(-1) === "open");
    return { states, close: Fiber.interrupt(door) };
  });
  return { room, open, sockets, place };
});
const run = <A, E>(story: Effect.Effect<A, E, never>) =>
  Effect.runPromise(story);

describe("the room of a person", () => {
  it("brings each offer to its device, and the answer back", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(id, { minLength: 1, maxLength: 4 }),
        fc.array(fc.tuple(fc.nat(3), offer), { minLength: 1, maxLength: 8 }),
        (ids, rings) =>
          run(
            Effect.scoped(
              Effect.gen(function* () {
                const { room, open, sockets } = yield* world();
                yield* Effect.forEach(ids, open);
                expect((yield* room.devices()).map(({ id }) => id)).toEqual(
                  ids,
                );
                const asked = rings.map(([at, offer]) => ({
                  ...{ device: ids[at % ids.length]!, offer },
                }));
                const answers = yield* Effect.forEach(
                  asked,
                  (ring) => {
                    // It says that it is there at any time.
                    sockets.get(ring.device)?.send(Heartbeat);
                    return room.ring(ring);
                  },
                  { concurrency: "unbounded" },
                );
                expect(answers).toEqual(
                  asked.map(({ device, offer }) => `${device} hears ${offer}`),
                );
              }),
            ),
          ),
      ),
      { numRuns: 20 },
    );
  });

  it("knows who is not there, or has left", async () => {
    await fc.assert(
      fc.asyncProperty(id, offer, (id, offer) =>
        run(
          Effect.scoped(
            Effect.gen(function* () {
              const { room, open } = yield* world();
              const ring = Effect.flip(room.ring({ device: id, offer }));
              expect(yield* ring).toEqual(new DeviceAway());
              const door = yield* open(id);
              yield* room.ring({ device: id, offer });
              yield* door.close;
              expect(door.states.at(-1)).toBe("closed");
              expect(yield* ring).toEqual(new DeviceAway());
              expect(yield* room.devices()).toEqual([]);
            }),
          ),
        ),
      ),
      { numRuns: 20 },
    );
  });

  it("lets several look in at the same time", async () => {
    await fc.assert(
      fc.asyncProperty(
        id,
        fc.uniqueArray(name, { minLength: 1, maxLength: 5 }),
        fc.integer({ min: 1, max: 3 }),
        (id, names, count) =>
          run(
            Effect.scoped(
              Effect.gen(function* () {
                const guests: DataChannel[] = [];
                const { room, open, place } = yield* world((offer, place) =>
                  Effect.gen(function* () {
                    const { here, there } = channelPair();
                    guests.push(here);
                    yield* Effect.forkScoped(
                      answerDevice(socketOf(there), place),
                    );
                    return offer;
                  }),
                );
                yield* Effect.forEach(names, (name) =>
                  place.makeFolder(place.root, name),
                );
                yield* open(id);
                const look = Effect.gen(function* () {
                  yield* room.ring({ device: id, offer: "Let me in" });
                  const { vfs } = yield* openDevice(
                    Effect.sync(() => guests.pop()!),
                  );
                  return yield* vfs.list(vfs.root);
                });
                const seen = yield* Effect.replicateEffect(look, count, {
                  concurrency: "unbounded",
                });
                for (const entries of seen) {
                  expect(new Set(entries.map(({ name }) => name))).toEqual(
                    new Set(names),
                  );
                }
              }),
            ),
          ),
      ),
      { numRuns: 10 },
    );
  });

  it("is found again by a device that lost it", async () => {
    await fc.assert(
      fc.asyncProperty(id, offer, (id, offer) =>
        run(
          Effect.scoped(
            Effect.gen(function* () {
              const { room, open, sockets } = yield* world();
              const { states } = yield* open(id);
              sockets.get(id)?.close();
              yield* until(() => states.at(-1) === "closed");
              yield* until(() => states.at(-1) === "open");
              expect(yield* room.ring({ device: id, offer })).toBe(
                `${id} hears ${offer}`,
              );
            }),
          ),
        ),
      ),
      // It waits for a second before it tries again.
      { numRuns: 3 },
    );
  });
});
