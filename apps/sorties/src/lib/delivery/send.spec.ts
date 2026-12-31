import type { Progress } from "./send";
import {
  MaxFileBytes,
  MaxFiles,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Exit, Fiber, Stream } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { faultOf, sendFiles } from "./send";

afterEach(() => vi.unstubAllGlobals());

const file = fc.record({
  name: fc.string({ minLength: 1 }),
  size: fc.oneof(
    fc.integer({ min: 1, max: MaxFileBytes }),
    fc.constantFrom(0, 1, MaxFileBytes, MaxFileBytes + 1),
  ),
});

describe("files to send together", () => {
  it("are refused only for their number and their size", async () => {
    await fc.assert(
      fc.property(fc.array(file, { maxLength: MaxFiles + 5 }), (files) => {
        const wrong = files.find(({ size }) => size < 1 || size > MaxFileBytes);
        expect(faultOf(files)).toEqual(
          files.length > MaxFiles
            ? { key: "files.tooMany" }
            : wrong
              ? { key: "files.wrongSize", name: wrong.name }
              : null,
        );
      }),
    );
  });
});

/** Sends files to a server that gives these answers first, then takes all. */
async function send(names: readonly string[], answers: readonly number[]) {
  const left = [...answers];
  const kept: string[] = [];
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    asked.push(url);
    const status = left.shift() ?? 204;
    if (status === 0) return Promise.reject(new TypeError("Offline"));
    if (status === 204) kept.push(url);
    return Promise.resolve(new Response(null, { status }));
  });
  const heard: Progress[] = [];
  const files = names.map((name) => new File(["x"], name));
  const exit = await Effect.runPromise(
    Effect.gen(function* () {
      const sending = yield* Effect.forkChild(
        Stream.runForEach(
          sendFiles({ ...usual.page, delivery: "7" }, files),
          (progress) => Effect.sync(() => heard.push(progress)),
        ).pipe(Effect.exit),
      );
      yield* TestClock.adjust("1 hour");
      return yield* Fiber.join(sending);
    }).pipe(Effect.provide(TestClock.layer())),
  );
  return { asked, exit, heard, kept };
}

const names = fc.array(fc.string(), { minLength: 1, maxLength: 6 });
const urls = (count: number) =>
  Array.from({ length: count }, (_, at) => `/api/deliveries/7/${String(at)}`);

describe("sending files", () => {
  it("puts each in its place, though the network goes for a while", async () => {
    await fc.assert(
      fc.asyncProperty(
        names,
        fc.array(fc.constantFrom(0, 500, 502, 503), { maxLength: 3 }),
        async (names, troubles) => {
          const { exit, heard, kept } = await send(names, troubles);
          expect(Exit.isSuccess(exit)).toBe(true);
          expect(kept).toEqual(urls(names.length));
          expect(heard).toEqual(
            names.map((_, at) => ({ done: at + 1, total: names.length })),
          );
        },
      ),
    );
  });

  it("stops at the first that is refused, and does not insist", async () => {
    await fc.assert(
      fc.asyncProperty(
        names,
        fc.nat(5),
        fc.constantFrom(401, 403, 404, 413),
        async (names, at, status) => {
          const before = at % names.length;
          const answers = [...urls(before).map(() => 204), status];
          const { asked, exit, kept } = await send(names, answers);
          expect(Exit.isFailure(exit)).toBe(true);
          expect(kept).toEqual(urls(before));
          expect(asked).toHaveLength(before + 1);
        },
      ),
    );
  });
});
