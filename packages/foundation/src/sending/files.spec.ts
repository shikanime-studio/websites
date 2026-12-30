import type { SendStep } from "./files";
import type { StoreFile } from "./store-file";
import { NoRoom } from "@shikanime-studio/transfert-sdk/sending";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FileEmpty, FileNotStored, FileUnread, TooManyFiles } from "./failures";
import { putFiles } from "./files";

const id = "a".repeat(20);

/** Transfert as a page sees it, which keeps what it is given. */
class Held {
  readonly stored = new Map<number, Blob>();
  opened = 0;
  /** Which files do not get through, however often it is tried. */
  lost: ReadonlySet<number> = new Set();
  isFull = false;

  readonly open = () =>
    Effect.suspend(() => {
      if (this.isFull) return Effect.fail(new NoRoom());
      this.opened += 1;
      return Effect.succeed({
        ...{ id, site: "https://transfert.test", uploadKey: "key" },
        arrived: [...this.stored.keys()],
      });
    });

  readonly store: StoreFile = (_, position, { name, blob }, onSent) =>
    Effect.suspend(() => {
      if (this.lost.has(position)) {
        return Effect.fail(new FileNotStored({ name, status: 422 }));
      }
      onSent(blob.size);
      this.stored.set(position, blob);
      return Effect.void;
    });
}

const content = fc.record({
  name: fc.string({ minLength: 1 }),
  bytes: fc.uint8Array({ minLength: 1, maxLength: 50 }),
});
const contents = fc.array(content, { minLength: 1, maxLength: 8 });
interface Content {
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** The files of an app, which counts how often each is read. */
const filesOf = (contents: readonly Content[]) => {
  const reads = contents.map(() => 0);
  return {
    reads,
    files: contents.map(({ name, bytes }, at) => ({
      name,
      read: Effect.sync(() => {
        reads[at] = (reads[at] ?? 0) + 1;
        return new Blob([new Uint8Array(bytes)]);
      }),
    })),
  };
};

const trial = (
  held: Held,
  files: Parameters<typeof putFiles>[2],
  read: Parameters<typeof putFiles>[3] = new Map(),
  report: (step: SendStep) => void = () => {},
) =>
  Effect.runPromise(
    Effect.result(putFiles(held, held.open, files, read, report)),
  );

describe("files of an app that are sent with a link", () => {
  it("are all behind it before anyone hears of it, and nothing goes back", async () => {
    await fc.assert(
      fc.asyncProperty(contents, async (contents) => {
        const held = new Held();
        const steps: SendStep[] = [];
        const sent = Result.getOrThrow(
          await trial(held, filesOf(contents).files, new Map(), (step) =>
            steps.push(step),
          ),
        );
        expect(sent.id).toBe(id);
        expect(held.stored.size).toBe(contents.length);
        for (const [at, { bytes }] of contents.entries()) {
          expect(
            new Uint8Array(await held.stored.get(at)!.arrayBuffer()),
          ).toEqual(new Uint8Array(bytes));
        }
        const sending = steps.filter(({ _tag }) => _tag === "Sending");
        expect(sending.map(({ done }) => done)).toEqual(
          sending.map(({ done }) => done).toSorted((a, b) => a - b),
        );
        expect(sending.at(-1)?.done).toBe(sending.at(-1)?.total);
      }),
    );
  });

  it("go on from where it stopped, and are not read twice", async () => {
    await fc.assert(
      fc.asyncProperty(contents, fc.nat(7), async (contents, stop) => {
        const at = stop % contents.length;
        const held = new Held();
        const { files, reads } = filesOf(contents);
        const read = new Map();
        held.lost = new Set([at]);
        expect(await trial(held, files, read)).toEqual(
          Result.fail(
            new FileNotStored({ name: contents[at]!.name, status: 422 }),
          ),
        );
        expect(held.stored.size).toBe(at);
        held.lost = new Set();
        expect(Result.isSuccess(await trial(held, files, read))).toBe(true);
        expect(held.stored.size).toBe(contents.length);
        expect(reads).toEqual(contents.map(() => 1));
      }),
    );
  });

  it("make no link when one of them can't go, and say which", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[contents, fc.nat(7), fc.boolean()],
        async (contents, one, isEmpty) => {
          const at = one % contents.length;
          const held = new Held();
          const files = filesOf(contents).files.map((file, index) =>
            index === at
              ? {
                  ...file,
                  read: isEmpty
                    ? Effect.succeed(new Blob())
                    : Effect.fail("broken"),
                }
              : file,
          );
          const { name } = contents[at]!;
          expect(await trial(held, files)).toEqual(
            Result.fail(
              isEmpty
                ? new FileEmpty({ name })
                : new FileUnread({ name, cause: "broken" }),
            ),
          );
          expect(held.opened).toBe(0);
        },
      ),
    );
  });

  it("are not even read when they are too many", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: MaxFiles + 1, max: MaxFiles + 9 }),
        async (count) => {
          const { files, reads } = filesOf(
            Array.from({ length: count }, (_, at) => ({
              name: String(at),
              bytes: new Uint8Array(1),
            })),
          );
          expect(await trial(new Held(), files)).toEqual(
            Result.fail(new TooManyFiles({ count })),
          );
          expect(reads.every((times) => times === 0)).toBe(true);
        },
      ),
    );
  });

  it("say why Transfert took none", async () => {
    const held = new Held();
    held.isFull = true;
    const { files } = filesOf([{ name: "a", bytes: new Uint8Array(1) }]);
    expect(await trial(held, files)).toEqual(Result.fail(new NoRoom()));
  });
});
