// @vitest-environment node
import type { Vfs } from "@shikanime-studio/vfs";
import { contentsOf, makeMemory } from "@shikanime-studio/vfs";
import { FinishedFolder } from "@shikanime-studio/vfs/drive";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sendFinished } from "./send-back";

const textOf = (drive: typeof Vfs.Service, id: string) =>
  Effect.flatMap(drive.file(id), (file) => Effect.promise(() => file.text()));

const photo = fc.constantFrom("a", "b", "c");
const step = fc.oneof(
  fc.record({ send: photo }),
  /** Someone else puts a file of that name there. */
  fc.record({ other: photo }),
  fc.record({ remove: photo }),
);

describe("sendFinished", () => {
  it("keeps the last of each photo, and all that others put there", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 12 }), (steps) =>
        Effect.gen(function* () {
          const drive = yield* makeMemory;
          const original = yield* drive.create({
            ...{ folder: drive.root, name: "a.jpg" },
            ...contentsOf(new Blob(["original"])),
          });
          /** What there should be, by the ids of the files. */
          const wanted = new Map<string, string>();
          const sent = new Map<string, string>();
          for (const [index, step] of steps.entries()) {
            const text = String(index);
            if ("send" in step) {
              const before = sent.get(step.send);
              const { id } = yield* sendFinished(
                drive,
                before,
                `${step.send}.jpg`,
                new Blob([text]),
              );
              if (before !== undefined && wanted.has(before)) {
                expect(id).toBe(before);
              }
              sent.set(step.send, id);
              wanted.set(id, text);
            } else if ("other" in step) {
              const { id } = yield* sendFinished(
                drive,
                undefined,
                `${step.other}.jpg`,
                new Blob([text]),
              );
              wanted.set(id, text);
            } else {
              const id = sent.get(step.remove);
              if (id === undefined || !wanted.delete(id)) continue;
              yield* drive.remove(id);
            }
          }
          expect(yield* textOf(drive, original.id)).toBe("original");
          const folder = (yield* drive.list(drive.root)).find(
            ({ name }) => name === FinishedFolder,
          );
          const files = folder ? yield* drive.list(folder.id) : [];
          const found = yield* Effect.forEach(files, ({ id }) =>
            Effect.map(textOf(drive, id), (text) => [id, text] as const),
          );
          expect(new Map(found)).toEqual(wanted);
        }).pipe(Effect.runPromise),
      ),
    );
  });
});
