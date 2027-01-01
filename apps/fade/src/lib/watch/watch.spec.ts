import { Deferred, Effect, Fiber, Result, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { changesIn, wholeOf } from "./watch";

const files = fc.uniqueArray(
  fc.record({
    id: fc.stringMatching(/^DSC\d{5}\.(?:ARW|JPG)$/),
    size: fc.nat({ max: 3 }),
    modifiedAt: fc.nat({ max: 3 }),
  }),
  { selector: ({ id }) => id },
);
type Files = typeof files extends fc.Arbitrary<infer A> ? A : never;
const byId = (some: Readonly<Files>) =>
  new Map(some.map((file) => [file.id, file]));

describe("which files of a folder are whole", () => {
  it("are those that stayed as they were", async () => {
    await fc.assert(
      fc.property(files, files, (now, before) => {
        const { whole } = wholeOf(now, byId(before));
        const stayed = now.filter((file) =>
          before.some(
            ({ id, size, modifiedAt }) =>
              id === file.id &&
              size === file.size &&
              modifiedAt === file.modifiedAt,
          ),
        );
        expect(whole).toEqual(stayed.filter(({ size }) => size > 0));
      }),
    );
  });

  it("are all that are begun, once nothing changes any more", async () => {
    await fc.assert(
      fc.property(files, (now) => {
        const { whole, growing } = wholeOf(now, new Map());
        expect(whole).toEqual([]);
        const later = wholeOf(now, byId(growing));
        expect(later).toEqual({ whole: growing, growing: [] });
      }),
    );
  });
});

describe("watching a folder", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Tells these kinds of change, one after the other, and counts who listens. */
  const watched = (kinds: readonly string[]) => {
    const open = { observers: 0 };
    class Observer {
      tell: (records: ReadonlyArray<{ type: string }>) => void;
      constructor(tell: Observer["tell"]) {
        this.tell = tell;
        open.observers++;
      }

      observe = async () => {
        for (const type of kinds) setTimeout(() => this.tell([{ type }]), 0);
      };

      disconnect = () => void open.observers--;
    }
    vi.stubGlobal("window", { FileSystemObserver: Observer });
    return open;
  };
  const folder = {} as FileSystemDirectoryHandle;

  it("ends with an error when the folder is gone, and lets go of it", async () => {
    const kinds = fc.array(fc.constantFrom("appeared", "modified", "unknown"));
    await fc.assert(
      fc.asyncProperty(kinds, async (before) => {
        const open = watched([...before, "errored"]);
        const ended = await Effect.runPromise(
          Effect.result(Stream.runDrain(changesIn(folder))),
        );
        expect(Result.isFailure(ended) && ended.failure._tag).toBe(
          "WatchEnded",
        );
        expect(open.observers).toBe(0);
      }),
      { numRuns: 20 },
    );
  });

  it("tells at least once, and lets go when nobody listens", async () => {
    const open = watched([]);
    let told = 0;
    await Effect.runPromise(
      Effect.gen(function* () {
        const begun = yield* Deferred.make<void>();
        const hear = Effect.suspend(() => {
          told++;
          return Deferred.succeed(begun, undefined);
        });
        const fiber = yield* Effect.forkChild(
          Stream.runForEach(changesIn(folder), () => hear),
        );
        yield* Deferred.await(begun);
        yield* Fiber.interrupt(fiber);
      }),
    );
    expect(told).toBe(1);
    expect(open.observers).toBe(0);
  });
});
