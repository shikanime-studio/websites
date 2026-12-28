import type { Destination } from "./export";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PickCancelled } from "../photos/fs";
import {
  chooseDestination,
  ExportFailed,
  exportName,
  exportPhoto,
  freeFileName,
} from "./export";
import { exporterOf, ownExporters } from "./exporters";

afterEach(() => void vi.unstubAllGlobals());

const type = fc.constantFrom(...ownExporters.map(({ id }) => id));
const base = fc.stringMatching(/^[\w -]{1,12}$/);

describe("exportName", () => {
  it("keeps the name, whatever the photo was", async () => {
    await fc.assert(
      fc.property(
        base,
        type,
        fc.constantFrom("", ".RAF", ".jpeg"),
        (name, to, was) => {
          expect(exportName(name + was, to)).toBe(
            `${name}.${exporterOf(to).extension}`,
          );
        },
      ),
    );
  });
});

describe("exportPhoto", () => {
  it("writes what was drawn, or leaves nothing, and asks before it draws", async () => {
    const step = fc.constantFrom("ok", "fails");
    await fc.assert(
      fc.property(
        step,
        step,
        step,
        type,
        async (asking, drawing, writing, to) => {
          const steps: string[] = [];
          const blob = new Blob(["photo"]);
          const act = <A, E>(name: string, plan: string, value: A, error: E) =>
            Effect.suspend(() => {
              steps.push(name);
              return plan === "ok" ? Effect.succeed(value) : Effect.fail(error);
            });
          const destination: Destination = {
            write: (file) => {
              expect(file).toBe(blob);
              const failure = new ExportFailed({ cause: "full" });
              return act("write", writing, undefined, failure);
            },
            abandon: Effect.sync(() => void steps.push("abandon")),
          };
          const result = await exportPhoto(
            "a.RAF",
            { type: to, quality: 1 },
            () => act("draw", drawing, blob, "undrawn" as const),
            () => act("ask", asking, destination, new PickCancelled()),
          ).pipe(Effect.result, Effect.runPromise);

          const plans = [asking, drawing, writing];
          const failed = plans.indexOf("fails");
          const names = ["ask", "draw", "write"];
          const expected = failed < 0 ? names : names.slice(0, failed + 1);
          if (failed > 0) expected.push("abandon");
          expect(steps).toEqual(expected);
          expect(result._tag).toBe(failed < 0 ? "Success" : "Failure");
        },
      ),
    );
  });
});

describe("chooseDestination", () => {
  it("removes the empty file of a picker, but never one with something in it", async () => {
    await fc.assert(
      fc.property(fc.nat(3), async (size) => {
        const remove = vi.fn(async () => {});
        const getFile = async () => new File([new Uint8Array(size)], "a.jpg");
        const pick = async () => ({ getFile, remove });
        vi.stubGlobal("showSaveFilePicker", pick);
        await chooseDestination("a.jpg", "image/jpeg").pipe(
          Effect.flatMap(({ abandon }) => abandon),
          Effect.runPromise,
        );
        expect(remove).toHaveBeenCalledTimes(size === 0 ? 1 : 0);
      }),
    );
  });

  it("tells a closed picker from one that failed", async () => {
    const ask = (error: Error) => {
      vi.stubGlobal("showSaveFilePicker", async () => {
        throw error;
      });
      return Effect.runPromise(
        Effect.flip(chooseDestination("a.jpg", "image/jpeg")),
      );
    };
    const closed = await ask(new DOMException("closed", "AbortError"));
    expect(closed._tag).toBe("PickCancelled");
    const refused = await ask(new DOMException("no", "SecurityError"));
    expect(refused._tag).toBe("ExportFailed");
  });
});

describe("freeFileName", () => {
  it("never answers with a name that the folder has", async () => {
    const index = fc.integer({ min: 1, max: 6 });
    const nameOf = (number: number) =>
      number === 1 ? "a.b.jpg" : `a.b ${number}.jpg`;
    await fc.assert(
      fc.asyncProperty(fc.uniqueArray(index), index, async (taken, folder) => {
        const has = taken.map(nameOf);
        const found = await freeFileName(
          {
            getFileHandle: async (name) => {
              const isFolder = name === nameOf(folder);
              if (has.includes(name) && !isFolder) {
                return {} as FileSystemFileHandle;
              }
              throw new DOMException(
                "",
                isFolder ? "TypeMismatchError" : "NotFoundError",
              );
            },
          },
          "a.b.jpg",
        );
        const used = new Set([...taken, folder]);
        const first = [1, 2, 3, 4, 5, 6, 7, 8].find((n) => !used.has(n))!;
        expect(found).toBe(nameOf(first));
      }),
    );
  });
});
