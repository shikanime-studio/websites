import type { SearchSource } from "@astryxdesign/core/Typeahead";
import type { StudioPerson } from "@shikanime-studio/sorties-sdk/contract";
import type { GuestItem } from "./guests";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { guestSource } from "./guest-source";
import { findGuests, withStudioPeople } from "./guests";

type Studio = typeof StudioPerson.Type;

const name = fc.stringMatching(/^[a-z]{2,8}$/);
const known = fc.uniqueArray(
  name.map((each) => ({
    name: each,
    email: `${each}@example.com`,
    hasAccount: true,
  })),
  { selector: ({ email }) => email },
);
const found: fc.Arbitrary<Studio[]> = fc.uniqueArray(
  fc.record({
    id: fc.uuid(),
    name,
    image: fc.constant(null),
    email: fc.constant(null),
  }),
  { selector: ({ id }) => id },
);

async function answer(source: SearchSource<GuestItem>, text: string) {
  const asked = source.search(text);
  await vi.advanceTimersByTimeAsync(1000);
  return asked;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("guestSource", () => {
  it("adds who was found to the people one knows", async () => {
    await fc.assert(
      fc.asyncProperty(
        known,
        found,
        name,
        fc.nat(900),
        async (people, studio, text, wait) => {
          const source = guestSource(
            // It may come before or after who was found.
            Effect.delay(Effect.succeed(people), wait),
            () => Effect.succeed(studio),
            usual.page,
          );
          expect(await answer(source, text)).toEqual(
            withStudioPeople(findGuests(text, people), studio),
          );
        },
      ),
    );
  });

  it("asks once for a name that is typed letter by letter", async () => {
    await fc.assert(
      fc.asyncProperty(name, async (text) => {
        const find = vi.fn(() => Effect.succeed([]));
        const source = guestSource(Effect.succeed([]), find, usual.page);
        const asked = Array.from(text, (_, at) => {
          source.cancel?.();
          return source.search(text.slice(0, at + 1));
        });
        await vi.advanceTimersByTimeAsync(1000);
        await Promise.all(asked);
        expect(find.mock.calls).toEqual([[text]]);
      }),
    );
  });

  it("never sends an address, or a single letter", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          name.map((each) => `${each}@example.com`),
          name.map((each) => `${each}@`),
          name.map((each) => each.slice(0, 1)),
        ),
        async (text) => {
          const find = vi.fn(() => Effect.succeed([]));
          await answer(guestSource(Effect.succeed([]), find, usual.page), text);
          expect(find).not.toHaveBeenCalled();
        },
      ),
    );
  });
});
