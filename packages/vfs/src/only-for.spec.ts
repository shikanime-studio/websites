import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeMemory } from "./memory";
import { onlyFor } from "./only-for";
import { makeOutbox } from "./outbox";
import { contentsOf } from "./vfs";

describe("files that wait for a drive", () => {
  it("go to nobody but whom they were made for", async () => {
    const people = fc.array(fc.constantFrom("a", "b", null), { minLength: 1 });
    await fc.assert(
      fc.asyncProperty(people, (signedIn) =>
        Effect.runPromise(
          Effect.gen(function* () {
            const drive = yield* makeMemory;
            let now: string | null = null;
            const { vfs, send, waiting } = onlyFor(
              "a",
              Effect.sync(() => now),
              makeOutbox(drive, yield* makeMemory),
            );
            yield* vfs.create({
              folder: vfs.root,
              name: "photo",
              ...contentsOf(new Blob(["x"])),
            });
            let isSent = false;
            for (const person of signedIn) {
              now = person;
              yield* Effect.ignore(send);
              isSent ||= person === "a";
              expect(yield* drive.list(drive.root)).toHaveLength(
                isSent ? 1 : 0,
              );
              expect(yield* waiting).toHaveLength(isSent ? 0 : 1);
            }
          }),
        ),
      ),
    );
  });
});
