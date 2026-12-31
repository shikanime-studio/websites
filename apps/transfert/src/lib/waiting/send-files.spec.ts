import type {
  SendFilesType,
  SendingProgress,
  TransferServer,
} from "./send-files";
import { newTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FilesRefused, NoAnswer, SendFiles, sendFiles } from "./send-files";

const transferId = fc
  .uint8Array({ minLength: 10, maxLength: 10 })
  .map((bytes) => newTransferId(() => bytes));

const contents = fc.array(fc.string({ minLength: 1 }), {
  minLength: 1,
  maxLength: 8,
});

const transferOf = (id: string, files: readonly string[]): SendFilesType =>
  SendFiles.make({
    id,
    files: files.map((text, at) => ({
      filename: `${String(at)}.txt`,
      size: new Blob([text]).size,
    })),
  });

/** How a request ends: with an answer, before it arrives, or after it. */
type Fate = "fine" | "away" | "answer lost";
const fates = fc.array(fc.constantFrom<Fate>("fine", "away", "answer lost"));

/** Has the contents by their address, and loses requests as it is told. */
function unreliable(fates: Fate[]) {
  const stored = new Map<string, string>();
  const links = new Set<string>();
  /** How many files were there each time that people were told. */
  const told: number[] = [];
  let uploads = 0;
  const request = <A>(take: () => Promise<A>) =>
    Effect.flatMap(
      Effect.promise(async () => {
        const fate = fates.shift() ?? "fine";
        return fate === "away" ? null : { fate, answer: await take() };
      }),
      (outcome) =>
        outcome?.fate === "fine"
          ? Effect.succeed(outcome.answer)
          : Effect.fail(new NoAnswer()),
    );
  const server: TransferServer = {
    reserve: ({ id, files }) =>
      request(async () => {
        links.add(id);
        return [...files.keys()].filter((at) =>
          stored.has(`${id}/${String(at)}`),
        );
      }),
    store: (id, position, file) =>
      request(async () => {
        uploads += 1;
        stored.set(`${id}/${String(position)}`, await file.text());
      }),
    tell: () =>
      Effect.sync(() => {
        told.push(stored.size);
      }),
  };
  return { server, stored, links, told, uploads: () => uploads };
}

describe("sendFiles", () => {
  it("brings each file once behind one link, whatever gets lost", async () => {
    await fc.assert(
      fc.asyncProperty(
        transferId,
        contents,
        fates,
        async (id, files, fates) => {
          const tries = fates.length + 1;
          const { server, stored, links, told, uploads } = unreliable([
            ...fates,
          ]);
          const kept = files.map((text) => new Blob([text]));
          const send = sendFiles(server, () => Effect.succeed(kept));
          const transfer = transferOf(id, files);
          await Effect.runPromise(
            Effect.retry(send(transfer), { times: tries }),
          );
          expect([...links]).toEqual([id]);
          expect([...stored]).toEqual(
            files.map((text, at) => [`${id}/${String(at)}`, text]),
          );
          expect(uploads()).toBe(files.length);
          // Nobody hears of a link before all of its files are there.
          expect(told).toEqual([files.length]);
        },
      ),
    );
  });

  it("tells how much has gone, up to all of it", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[transferId, contents, fates],
        async (id, files, fates) => {
          const { server } = unreliable([...fates]);
          const told: SendingProgress[] = [];
          const kept = files.map((text) => new Blob([text]));
          const send = sendFiles(
            {
              ...server,
              store: (id, position, file, onSent) =>
                Effect.tap(server.store(id, position, file, onSent), () =>
                  // With what is around the file on its way.
                  Effect.sync(() => onSent(file.size + 100)),
                ),
            },
            () => Effect.succeed(kept),
            (progress) => told.push(progress),
          );
          const total = kept.reduce((sum, { size }) => sum + size, 0);
          await Effect.runPromise(
            Effect.retry(send(transferOf(id, files)), {
              times: fates.length + 1,
            }),
          );
          for (const { sentBytes, totalBytes } of told) {
            expect(totalBytes).toBe(total);
            expect(sentBytes).toBeLessThanOrEqual(total);
          }
        },
      ),
    );
  });

  it("does not need the files once they are all there", async () => {
    await fc.assert(
      fc.asyncProperty(transferId, contents, async (id, files) => {
        const { server } = unreliable([]);
        const transfer = transferOf(id, files);
        const kept = files.map((text) => new Blob([text]));
        await Effect.runPromise(
          sendFiles(server, () => Effect.succeed(kept))(transfer),
        );
        const again = sendFiles(server, () => Effect.succeed(null))(transfer);
        await expect(Effect.runPromise(again)).resolves.toBeUndefined();
      }),
    );
  });

  it("says when a file is not on the device any more", async () => {
    await fc.assert(
      fc.asyncProperty(
        transferId,
        contents,
        fc.option(fc.nat()),
        async (id, files, left) => {
          const kept =
            left === null
              ? null
              : files
                  .slice(0, left % files.length)
                  .map((text) => new Blob([text]));
          const { server } = unreliable([]);
          const send = sendFiles(server, () => Effect.succeed(kept));
          expect(
            await Effect.runPromise(Effect.flip(send(transferOf(id, files)))),
          ).toEqual(new FilesRefused({ reason: "lost" }));
        },
      ),
    );
  });
});

describe("what is kept of files to send", () => {
  it("is read back as it was kept", async () => {
    const codec = Schema.fromJsonString(SendFiles);
    await fc.assert(
      fc.property(transferId, contents, (id, files) => {
        const transfer = transferOf(id, files);
        const kept = Schema.encodeSync(codec)(transfer);
        expect(Schema.decodeUnknownSync(codec)(kept)).toEqual(transfer);
      }),
    );
  });
});
