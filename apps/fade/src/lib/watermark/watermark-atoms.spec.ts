import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Kind } from "./watermark";
import { Effect, Exit } from "effect";
import {
  getResult,
  make as makeRegistry,
  mount,
} from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { pictureUrlAtom } from "../backdrops/picture-atoms";
import { pictureIdOf } from "../backdrops/pictures";
import { keepPicture } from "../backdrops/pictures-store";
import { failureOf } from "../failures";
import { readLogo } from "./logo";
import { KindSchema } from "./watermark";
import {
  chooseLogoAtom,
  watermarkAtom,
  watermarkChoiceAtom,
} from "./watermark-atoms";

beforeEach(() => localStorage.clear());

const size = fc.integer({ min: 1, max: 24 });
const color = fc
  .integer({ min: 0, max: 0xffffff })
  .map((value) => `#${value.toString(16).padStart(6, "0")}`);

const logoOf = async (width: number, height: number, fill: string) => {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  context.fillStyle = fill;
  context.fillRect(0, 0, width, height);
  return new File([await canvas.convertToBlob()], "logo.png", {
    type: "image/png",
  });
};

/** As a browser that was cleaned. */
async function forgetPictures() {
  // The first one makes the table.
  await Effect.runPromise(keepPicture(new Blob()));
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("fade-pictures");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const change = database.transaction("pictures", "readwrite");
      change.objectStore("pictures").clear();
      change.oncomplete = () => {
        database.close();
        resolve();
      };
    };
  });
}

/** With what the panel and the photo keep open. */
const withRegistry = <A>(test: (registry: AtomRegistry) => Promise<A>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const registry = makeRegistry();
        yield* mount(registry, watermarkChoiceAtom);
        yield* mount(registry, watermarkAtom);
        yield* mount(registry, chooseLogoAtom);
        return yield* Effect.promise(() => test(registry));
      }),
    ),
  );

const exported = (registry: AtomRegistry) =>
  Effect.runPromiseExit(
    getResult(registry, watermarkAtom, { suspendOnWaiting: true }),
  );

const chosen = (registry: AtomRegistry) =>
  Effect.runPromise(
    getResult(registry, chooseLogoAtom, { suspendOnWaiting: true }),
  );

const wordsOf = (exit: Awaited<ReturnType<typeof exported>>) =>
  Exit.isFailure(exit) ? failureOf(exit.cause) : null;

describe("the watermark of an export", () => {
  it("is no export while a logo is wanted and none was chosen", () =>
    withRegistry(async (registry) => {
      registry.set(watermarkChoiceAtom, { kind: "picture" });
      expect(wordsOf(await exported(registry))).toBe("watermark.unchosen");
      registry.set(watermarkChoiceAtom, { kind: "none" });
      expect(await exported(registry)).toEqual(Exit.succeed(undefined));
    }));

  it("has a logo again that was gone, and so has the panel", async () => {
    await fc.assert(
      fc.asyncProperty(size, size, color, async (width, height, fill) => {
        localStorage.clear();
        const file = await logoOf(width, height, fill);
        const id = await Effect.runPromise(
          Effect.flatMap(readLogo(file), pictureIdOf),
        );
        await forgetPictures();
        await withRegistry(async (registry) => {
          registry.mount(pictureUrlAtom(id));
          registry.set(watermarkChoiceAtom, { kind: "picture", picture: id });
          expect(wordsOf(await exported(registry))).toBe("watermark.missing");
          registry.set(chooseLogoAtom, file);
          await chosen(registry);
          expect(Exit.isSuccess(await exported(registry))).toBe(true);
          const url = getResult(registry, pictureUrlAtom(id), {
            suspendOnWaiting: true,
          });
          expect(await Effect.runPromise(url)).toMatch(/^blob:/);
        });
      }),
      { numRuns: 5 },
    );
  });

  it("stays what was chosen while a logo was read", async () => {
    const others = KindSchema.literals.filter(
      (kind): kind is Kind => kind !== "picture",
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...others),
        color,
        async (kind, fill) => {
          localStorage.clear();
          const file = await logoOf(8, 8, fill);
          await withRegistry(async (registry) => {
            registry.set(watermarkChoiceAtom, { kind: "picture" });
            registry.set(chooseLogoAtom, file);
            registry.set(watermarkChoiceAtom, { kind });
            await chosen(registry);
            const choice = registry.get(watermarkChoiceAtom);
            expect(choice.kind).toBe(kind);
            expect(choice.picture).toBeDefined();
          });
        },
      ),
      { numRuns: 5 },
    );
  });
});
