// @vitest-environment node
import { makeMemory } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { saveExport } from "./drive-export";

describe("saveExport", () => {
  it("keeps every export, also those of one name at once", async () => {
    const names = fc.array(fc.constantFrom("a.jpg", "a (2).jpg", "b.png"), {
      maxLength: 5,
    });
    await fc.assert(
      fc.asyncProperty(names, fc.boolean(), (all, isSynced) =>
        Effect.gen(function* () {
          const drive = yield* makeMemory;
          const { id } = yield* drive.makeFolder(drive.root, "shoot");
          const folder = isSynced ? id : null;
          const saved = yield* Effect.forEach(
            all,
            (name, index) =>
              Effect.map(
                saveExport(drive, folder, name, new Blob([String(index)])),
                (entry) => entry.name,
              ),
            { concurrency: "unbounded" },
          );
          expect(new Set(saved).size).toBe(all.length);
          if (all.length === 0) return;

          const top = yield* drive.list(drive.root);
          const home = isSynced
            ? id
            : top.find(({ name }) => name === "Fade")!.id;
          const [exports, ...others] = yield* drive.list(home);
          expect([exports!.name, others]).toEqual(["Exports", []]);
          const files = yield* drive.list(exports!.id);
          expect(files).toHaveLength(all.length);
          for (const [index, name] of saved.entries()) {
            const file = files.find((entry) => entry.name === name)!;
            const held = yield* drive.file(file.id);
            expect(yield* Effect.promise(() => held.text())).toBe(
              String(index),
            );
          }
        }).pipe(Effect.runPromise),
      ),
    );
  });
});
