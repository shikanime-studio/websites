import type { Changes } from "@shikanime-studio/boites-sdk/boxes";
import type { Platform } from "../testings/platform";
import { Duration, Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  miscounted,
  needed,
  objects,
  startPlatform,
} from "../testings/platform";
import { collect } from "../testings/service";
import { newBox } from "../testings/stores";
import { erase, listBin, putBack } from "./bin";
import { changesSince } from "./changes";
import { clean } from "./clean";
import { readRevision } from "./contents";
import { list, makeFolder, move, remove } from "./entries";
import { keep, letGo } from "./keeps";
import { begin, fill, finish } from "./uploads";

vi.setConfig({ testTimeout: 240_000 });

/**
 * A box that is used for months: files come, change and go, some of their
 * revisions are kept, days pass, and devices ask now and then what is new.
 */

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterEach(() => vi.useRealTimers());
afterAll(() => platform.dispose());

const pick = fc.nat();
const bytes = fc.uint8Array({ maxLength: 8 });
const command = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({ do: fc.constant("create"), pick, bytes }),
  },
  {
    weight: 2,
    arbitrary: fc.record({ do: fc.constant("replace"), pick, bytes }),
  },
  fc.record({ do: fc.constant("folder"), pick }),
  { weight: 2, arbitrary: fc.record({ do: fc.constant("remove"), pick }) },
  fc.record({ do: fc.constant("begin"), pick }),
  { weight: 2, arbitrary: fc.record({ do: fc.constant("move"), pick }) },
  { weight: 2, arbitrary: fc.record({ do: fc.constant("putBack"), pick }) },
  fc.record({ do: fc.constant("erase"), pick }),
  fc.record({ do: fc.constant("keep"), pick }),
  fc.record({ do: fc.constant("letGo"), pick }),
  { weight: 3, arbitrary: fc.record({ do: fc.constant("ask"), pick }) },
  {
    weight: 2,
    arbitrary: fc.record({
      do: fc.constant("wait"),
      days: fc.constantFrom(1, 3, 31),
    }),
  },
);

const Day = Duration.toMillis("1 day");
const span = fc.integer({ min: 1, max: 40 }).map(Duration.days);
const policy = fc.record({
  mostChanges: fc.integer({ min: 1, max: 3 }),
  binKeptFor: span,
  uploadGivenUpAfter: span,
  uploadKeptFor: span,
});

/** What a device knows of the box, from the changes alone. */
class Device {
  readonly known = new Map<string, unknown>();
  since: string | undefined;

  hear(news: Changes): void {
    if (news.kind === "reset") {
      this.known.clear();
      this.since = undefined;
      return;
    }
    for (const { folder, entry } of news.changed) {
      this.known.set(entry.id, { folder, entry });
    }
    for (const id of news.removed) this.known.delete(id);
    this.since = news.next;
  }
}

const chosen = <A>(from: readonly A[], pick: number): A | undefined =>
  from[pick % from.length];

it("tells every device the truth, and has what is needed and no more", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(command, { maxLength: 25 }),
      policy,
      async (commands, policy) => {
        vi.useFakeTimers({ toFake: ["Date"] });
        const { store, box } = await newBox(platform, { policy });
        const devices = [new Device(), new Device()];
        const kept = new Map<string, { revision: string; bytes: number[] }>();
        const written = new Map<string, number[]>();

        const all = Effect.gen(function* () {
          const found = new Map<string, unknown>();
          const files: { id: string; revision: string }[] = [];
          const folders = ["root"];
          for (const folder of folders) {
            for (const entry of yield* list(store, box, folder)) {
              found.set(entry.id, { folder, entry });
              if (entry.kind === "file") files.push(entry);
              else folders.push(entry.id);
            }
          }
          return { found, files, folders };
        });
        const send = (
          what: Parameters<typeof begin>[3],
          some: Uint8Array,
          id = crypto.randomUUID(),
        ) =>
          Effect.gen(function* () {
            yield* begin(store, box, id, what);
            if (some.length > 0) yield* fill(store, box, { id, part: 0 }, some);
            written.set(id, [...some]);
            yield* finish(store, box, id);
          });
        const ask = (device: Device) =>
          Effect.map(changesSince(store, box, device.since), (news) => {
            device.hear(news);
            return news.kind === "reset" || news.more === "yes";
          });

        const perform = (step: (typeof commands)[number]) =>
          Effect.gen(function* () {
            if ("days" in step) {
              vi.setSystemTime(Date.now() + step.days * Day);
              yield* clean(store);
              return;
            }
            const { files, folders, found } = yield* all;
            const folder = chosen(folders, step.pick) ?? "root";
            const file = chosen(files, step.pick);
            const name = crypto.randomUUID();
            if ("bytes" in step) {
              const size = step.bytes.length;
              if (step.do === "create") {
                yield* send({ kind: "create", folder, name, size }, step.bytes);
              } else if (file) {
                yield* send({ kind: "replace", id: file.id, size }, step.bytes);
              }
              return;
            }
            switch (step.do) {
              case "folder":
                yield* makeFolder(store, box, name, { folder, name });
                break;
              case "remove": {
                const gone = chosen([...found.keys()], step.pick);
                if (gone !== undefined) yield* remove(store, box, gone);
                break;
              }
              case "move": {
                const moved = chosen([...found.keys()], step.pick);
                if (moved === undefined) break;
                yield* move(store, box, moved, { folder, name }).pipe(
                  // Into itself, which changes nothing.
                  Effect.catchTag("InsideItself", () => Effect.void),
                );
                break;
              }
              case "putBack":
              case "erase": {
                const { items } = yield* listBin(store, box, undefined);
                const item = chosen(items, step.pick);
                if (!item) break;
                const use = step.do === "erase" ? erase : putBack;
                yield* use(store, box, item.entry.id);
                break;
              }
              case "begin":
                yield* begin(store, box, name, {
                  kind: "create",
                  folder,
                  name,
                  size: 1,
                });
                yield* fill(
                  store,
                  box,
                  { id: name, part: 0 },
                  Uint8Array.of(1),
                );
                break;
              case "keep":
                if (file) {
                  const { revision } = file;
                  yield* keep(store, box, name, [revision]);
                  kept.set(name, {
                    revision,
                    bytes: written.get(revision) ?? [],
                  });
                }
                break;
              case "letGo": {
                const id = chosen([...kept.keys()], step.pick);
                if (id !== undefined) {
                  yield* letGo(store, box, id);
                  kept.delete(id);
                }
                break;
              }
              case "ask": {
                const device = chosen(devices, step.pick);
                if (device) yield* ask(device);
                break;
              }
            }
          });

        await Effect.runPromise(
          Effect.gen(function* () {
            for (const step of commands) yield* perform(step);
            const wrong = Effect.promise(() => miscounted(platform));
            expect(yield* wrong).toEqual([]);
            // Whatever happened, what is kept can be read.
            for (const { revision, bytes } of kept.values()) {
              const held = yield* Effect.flatMap(
                readRevision(store, box, revision, {}),
                collect,
              );
              expect(held).toEqual(bytes);
            }
            const { found } = yield* all;
            for (const device of devices) {
              while (yield* ask(device));
              expect(device.known).toEqual(found);
            }
            // After a while without news, only what is needed is left.
            for (const id of kept.keys()) yield* letGo(store, box, id);
            vi.setSystemTime(Date.now() + 41 * Day);
            yield* clean(store);
            expect(yield* Effect.promise(() => objects(platform))).toEqual(
              yield* Effect.promise(() => needed(platform)),
            );
            expect((yield* all).found).toEqual(found);
            expect(yield* wrong).toEqual([]);
          }),
        );
        const { results } = await platform.env.DB.prepare(
          `select 1 from entry where deleted_at is not null
           union all select 1 from upload union all select 1 from content
             where unused_since is not null`,
        ).all();
        expect(results).toEqual([]);
      },
    ),
    { numRuns: 25 },
  );
});
