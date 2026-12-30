import type { SendStep } from "./files";
import type { SendServer } from "./send-server";
import { usualDetails } from "@shikanime-studio/sdk/details";
import { addressesIn } from "@shikanime-studio/sdk/recipients";
import { NoRoom } from "@shikanime-studio/sdk/sending";
import { MaxFiles } from "@shikanime-studio/sdk/transfer";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  FileEmpty,
  FileNotStored,
  FileUnread,
  NoAnswer,
  TooManyFiles,
} from "./failures";
import { sendFiles } from "./files";

/** Transfert as a page sees it, which keeps what it is given. */
class Held implements SendServer {
  readonly stored = new Map<number, Blob>();
  readonly emailed: number[] = [];
  opened = 0;
  /** Which files do not get through, however often it is tried. */
  lost: ReadonlySet<number> = new Set();
  isFull = false;
  isMute = false;

  readonly check = Effect.void;
  readonly open: SendServer["open"] = ({ id = "" }) =>
    Effect.suspend(() => {
      if (this.isFull) return Effect.fail(new NoRoom());
      this.opened += 1;
      return Effect.succeed({
        ...{ id, site: "https://transfert.test", uploadKey: "key" },
        ...{ expiresAt: 1, arrived: [...this.stored.keys()] },
      });
    });

  readonly store: SendServer["store"] = (_, position, { name, blob }, onSent) =>
    Effect.suspend(() => {
      if (this.lost.has(position)) {
        return Effect.fail(new FileNotStored({ name, status: 422 }));
      }
      onSent(blob.size);
      this.stored.set(position, blob);
      return Effect.void;
    });

  readonly email: SendServer["email"] = ({ addresses }) =>
    Effect.suspend(() => {
      if (this.isMute) return Effect.fail(new NoAnswer({ cause: "away" }));
      this.emailed.push(this.stored.size);
      return Effect.succeed(
        addresses.map((email) => ({ email, outcome: "sent" as const })),
      );
    });

  readonly revoke: SendServer["revoke"] = () => Effect.void;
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

const { addresses } = addressesIn("aya@example.com tom@example.com");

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
  server: SendServer,
  files: Parameters<typeof sendFiles>[1]["files"],
  read: Parameters<typeof sendFiles>[2] = new Map(),
  report: (step: SendStep) => void = () => {},
) =>
  Effect.runPromise(
    Effect.result(
      sendFiles(
        server,
        {
          ...{ id: "a".repeat(20), files, addresses },
          ...{ details: usualDetails, language: "en" },
        },
        read,
        report,
      ),
    ),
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
        expect(sent).toMatchObject({
          count: contents.length,
          url: `https://transfert.test/t/${"a".repeat(20)}`,
          recipients: addresses.map((email) => ({ email, outcome: "sent" })),
        });
        expect(held.emailed).toEqual([contents.length]);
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
        expect(held.emailed).toEqual([]);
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

  it("have their link even when nobody could be told", async () => {
    await fc.assert(
      fc.asyncProperty(contents, async (contents) => {
        const held = new Held();
        held.isMute = true;
        const { recipients } = Result.getOrThrow(
          await trial(held, filesOf(contents).files),
        );
        expect(recipients).toEqual(
          addresses.map((email) => ({ email, outcome: "waiting" })),
        );
      }),
    );
  });

  it("say why Transfert took none", async () => {
    const held = new Held();
    held.isFull = true;
    const { files } = filesOf([{ name: "a", bytes: new Uint8Array(1) }]);
    expect(await trial(held, files)).toEqual(Result.fail(new NoRoom()));
  });
});
