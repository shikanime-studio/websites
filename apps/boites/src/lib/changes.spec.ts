import type { Platform } from "../testings/platform";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startPlatform } from "../testings/platform";
import { newBox } from "../testings/stores";
import { changesSince } from "./changes";

// What the changes tell over months is in `clean.spec.ts`.

/** How it writes what a device heard of last. */
const Written = /^\d+\.\d+\./;

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

it("starts again with what it did not write itself", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(
      fc.string().filter((text) => !Written.test(text)),
      async (since) => {
        const news = await Effect.runPromise(changesSince(store, box, since));
        expect(news).toEqual({ kind: "reset" });
      },
    ),
  );
});
