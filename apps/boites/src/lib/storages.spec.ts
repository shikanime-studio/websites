import type { Platform } from "../testings/platform";
import type { Storage } from "./storage";
import type { OpenBox, Store } from "./store";
import { NotFound, Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { newGoogle } from "../testings/google";
import {
  miscounted,
  needed,
  objects,
  startPlatform,
} from "../testings/platform";
import { collect } from "../testings/service";
import { newBox, storeOf } from "../testings/stores";
import { erase } from "./bin";
import { describeBox, openBox } from "./boxes";
import { clean } from "./clean";
import { list, read, remove } from "./entries";
import { chooseStorage } from "./storages";
import { begin, cancel, fill, finish } from "./uploads";

vi.setConfig({ testTimeout: 120_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const run = Effect.runPromise;
const bytes = fc.uint8Array({ maxLength: 40 }).map((all) => all.slice());

const start = (store: Store, box: OpenBox, id: string, size: number) =>
  begin(store, box, id, { kind: "create", folder: "root", name: id, size });

const send = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  all: Uint8Array,
  id: string = crypto.randomUUID(),
) {
  yield* start(store, box, id, all.length);
  if (all.length > 0) yield* fill(store, box, { id, part: 0 }, all);
  return yield* finish(store, box, id);
});

/** Someone whose storage can be there, away for now, or taken back. */
async function newOwner(options?: Parameters<typeof newGoogle>[1]) {
  const { server, person, storage } = await newGoogle(platform, options);
  const now: { storage: Storage | "away" | null } = { storage };
  const store = storeOf(platform, {
    ownOf: () =>
      now.storage === "away"
        ? Effect.fail(new Unavailable({ message: "Away" }))
        : Effect.succeed(now.storage),
  });
  const open = openBox(store, { app: "fade", person }, "drive");
  return { server, person, storage, now, store, open };
}

const tagOf = <A, E extends { readonly _tag: string }>(
  asked: Effect.Effect<A, E>,
) =>
  Effect.match(asked, {
    onSuccess: () => "done",
    onFailure: ({ _tag }) => _tag,
  });

it("keeps files where their owner chose, and reads them wherever they are", async () => {
  const files = fc.array(
    fc.record({ all: bytes, where: fc.constantFrom("studio", "google") }),
    { minLength: 1, maxLength: 6 },
  );
  await fc.assert(
    fc.asyncProperty(files, async (files) => {
      const { server, person, store, open } = await newOwner();
      await platform.env.DB.prepare(
        "update person set storage_since = 1 where id = ?",
      )
        .bind(person)
        .run();
      const sent = [];
      for (const { all, where } of files) {
        await run(chooseStorage(store, person, where));
        const box = await run(open);
        expect(box).toMatchObject({ storage: where, room: "some" });
        sent.push({ all, where, file: await run(send(store, box, all)) });
      }
      const box = await run(open);
      for (const { all, file } of sent) {
        const held = Effect.flatMap(read(store, box, file.id, {}), collect);
        expect(await run(held)).toEqual([...all]);
      }
      const inGoogle = sent.filter(({ where }) => where === "google");
      // By their own names, in one folder.
      expect(server.paths().filter((path) => path.includes("="))).toHaveLength(
        inGoogle.length,
      );
      for (const { file } of inGoogle) {
        expect(server.names()).toContain(file.name);
      }
      expect(server.names().filter((name) => name === "Boites")).toHaveLength(
        inGoogle.length > 0 ? 1 : 0,
      );
      expect(await objects(platform)).toEqual(await needed(platform));
      expect(await miscounted(platform)).toEqual([]);

      for (const { file } of sent) await run(remove(store, box, file.id));
      await run(erase(store, box, undefined));
      await run(clean(store));
      expect(server.names().filter((name) => name !== "Boites")).toEqual([]);
      expect(await objects(platform)).toEqual(await needed(platform));
      expect(await miscounted(platform)).toEqual([]);
    }),
    { numRuns: 15 },
  );
});

it("leaves the room to Google, and says when it is full", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(bytes, { minLength: 1, maxLength: 5 }),
      fc.nat({ max: 80 }),
      async (all, room) => {
        const { store, open } = await newOwner({ room });
        const box = await run(open);
        let used = 0;
        for (const some of all) {
          const id = crypto.randomUUID();
          const fits = used + some.length <= room;
          expect(await run(tagOf(send(store, box, some, id)))).toBe(
            fits ? "done" : "Full",
          );
          if (fits) used += some.length;
          else await run(cancel(store, box, id));
        }
        expect(await run(describeBox(store, box))).toEqual({
          id: box.id,
          storage: "google",
          used,
          quota: room,
        });
        expect(await miscounted(platform)).toEqual([]);
      },
    ),
    { numRuns: 15 },
  );
});

it("leaves nothing in Google of an upload that is given up", async () => {
  await fc.assert(
    fc.asyncProperty(bytes, fc.nat({ max: 2 }), async (all, moment) => {
      const { server, store, open } = await newOwner();
      const box = await run(open);
      const id = crypto.randomUUID();
      const begun = start(store, box, id, all.length);
      const steps = [
        begun,
        Effect.andThen(
          begun,
          Effect.exit(fill(store, box, { id, part: 0 }, all)),
        ),
        Effect.all([Effect.exit(send(store, box, all, id)), begun], {
          concurrency: "unbounded",
        }),
      ];
      await run(Effect.exit(steps[moment] ?? Effect.void));
      await run(cancel(store, box, id));
      const files = await run(list(store, box, "root"));
      expect(server.names().filter((name) => name !== "Boites")).toEqual(
        files.map(({ name }) => name),
      );
    }),
    { numRuns: 20 },
  );
});

it("waits for a storage that is away, and lets go of one taken back", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(bytes, { minLength: 1, maxLength: 3 }),
      fc.constantFrom("away" as const, null),
      async (all, end) => {
        const { server, storage, now, store, open } = await newOwner();
        const box = await run(open);
        const files = [];
        for (const some of all) files.push(await run(send(store, box, some)));
        const names = server.names();
        const other = await newBox(platform);
        const theirs = await run(
          send(other.store, other.box, new Uint8Array(3)),
        );

        now.storage = end;
        for (const { id, size } of files) {
          expect(await run(tagOf(read(store, box, id, {})))).toBe(
            size === 0 ? "done" : "Unavailable",
          );
          await run(remove(store, box, id));
        }
        await run(erase(store, box, undefined));
        // What is ours is erased all the same.
        await run(remove(other.store, other.box, theirs.id));
        await run(erase(other.store, other.box, undefined));
        await run(clean(store));
        expect(await objects(platform)).toEqual(await needed(platform));
        // Nothing went in Google while it did not let us in.
        expect(server.names()).toEqual(names);

        now.storage = storage;
        await run(clean(store));
        const left = server.names().filter((name) => name !== "Boites");
        // What was away is erased now. What was taken back is only theirs.
        expect(left).toHaveLength(end === "away" ? 0 : all.length);
        const { id } = files[0] ?? { id: "" };
        expect(await run(Effect.flip(read(store, box, id, {})))).toEqual(
          new NotFound({ id }),
        );
      },
    ),
    { numRuns: 12 },
  );
});
