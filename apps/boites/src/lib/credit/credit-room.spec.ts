import type { Platform } from "../../testings/platform";
import { Credit, CreditClosed } from "@shikanime-studio/accounts-sdk/credit";
import { costOf } from "@shikanime-studio/accounts-sdk/prices";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { Duration, Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it } from "vitest";
import { miscounted, startPlatform } from "../../testings/platform";
import { newBox, usualPolicy } from "../../testings/stores";
import { describeBox } from "../boxes";
import { begin } from "../uploads";
import { bytesFor, creditRoomOf } from "./credit-room";

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const micros = fc.integer({ min: -10_000_000, max: 100_000_000 });

it("gives the room that credit pays for as long as it lasts, and no more", () =>
  fc.assert(
    fc.property(micros, fc.integer({ min: 1, max: 365 }), (left, days) => {
      const bytes = bytesFor(left, { creditLasts: Duration.days(days) });
      expect(costOf("storage", bytes) * days).toBeLessThanOrEqual(
        Math.max(0, left),
      );
      // Another megabyte, the least that is counted, would not last.
      expect(costOf("storage", bytes + 1_000_000) * days).toBeGreaterThan(left);
    }),
  ));

it("gives none while paying is closed, or Accounts is away", async () => {
  const unused = () => Effect.die("Nothing is taken here.");
  const roomWith = (of: (typeof Credit)["Service"]["of"]) =>
    Effect.runPromise(
      Effect.provideService(creditRoomOf("someone", usualPolicy), Credit, {
        of,
        take: unused,
        giveBack: unused,
      }),
    );
  expect(await roomWith(() => Effect.fail(new CreditClosed()))).toBe(0);
  const away = new AppAway({ cause: "a test" });
  expect(await roomWith(() => Effect.fail(away))).toBe(0);
});

const size = fc.nat({ max: 60 });

it("takes files past what is free, as far as credit and the studio go", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(size, { minLength: 1, maxLength: 6 }),
      ...([size, size, fc.nat({ max: 200 })] as const),
      async (sizes, quota, creditRoom, most) => {
        const others =
          (await platform.env.DB.prepare(
            "select sum(used_bytes) as used from person",
          ).first<number>("used")) ?? 0;
        const mostOfAll = others + most;
        const room = { quota, creditRoom, mostOfAll };
        const { store, box } = await newBox(platform, room);
        const allowed = Math.max(
          quota,
          Math.min(quota + creditRoom, mostOfAll),
        );
        let used = 0;
        for (const size of sizes) {
          const name = crypto.randomUUID();
          const what = { kind: "create", folder: "root", name, size } as const;
          const answer = await Effect.runPromise(
            begin(store, box, name, what).pipe(
              Effect.as("Taken"),
              Effect.catchTag(["Full", "StudioFull"], ({ _tag }) =>
                Effect.succeed(_tag),
              ),
            ),
          );
          const isOver = used + size > allowed;
          const isStudioOver = used + size > most;
          expect(answer).toBe(
            isOver ? "Full" : isStudioOver ? "StudioFull" : "Taken",
          );
          if (answer === "Taken") used += size;
        }
        const shown = await Effect.runPromise(describeBox(store, box));
        expect(shown).toMatchObject({
          used,
          quota: used > quota ? allowed : quota,
        });
        expect(await miscounted(platform)).toEqual([]);
      },
    ),
    { numRuns: 25 },
  );
}, 60_000);
