import type { News, NewsApp } from "@shikanime-studio/accounts-sdk/news";
import type { NewsChange } from "./news-changes";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { newsWith } from "./news-changes";

/** Few of them, so that changes meet what they are about. */
const ids = ["a", "b", "c"] as const;
const app = fc.constantFrom<NewsApp>("sorties", "transfert");
const said = { title: "t", body: "b" };

const news: fc.Arbitrary<News> = fc.record({
  email: fc.constant("ann@example.com"),
  items: fc.tuple(fc.boolean(), fc.boolean(), fc.boolean()).map((read) =>
    ids.map((id, at) => ({
      id,
      app: "sorties" as const,
      words: { en: said, fr: said, ja: said },
      path: "/",
      toldAt: 0,
      state: read[at] ? ("read" as const) : ("new" as const),
    })),
  ),
  muted: fc.uniqueArray(app),
});
const changes: fc.Arbitrary<NewsChange[]> = fc.array(
  fc.oneof(
    fc.record({
      _tag: fc.constant("readNews" as const),
      ids: fc.subarray([...ids]),
    }),
    fc.record({
      _tag: fc.constant("switchNews" as const),
      app,
      state: fc.constantFrom("on" as const, "muted" as const),
    }),
  ),
);

const readOf = ({ items }: News) =>
  items.filter(({ state }) => state === "read").map(({ id }) => id);
const sorted = (news: News) => ({ ...news, muted: [...news.muted].sort() });

describe("news with changes that wait", () => {
  it("is what the server will have, however many it has already", async () => {
    await fc.assert(
      fc.property(news, changes, fc.nat(), (start, made, pick) => {
        const taken = newsWith(start, made.slice(0, pick % (made.length + 1)));
        expect(sorted(newsWith(taken, made))).toEqual(
          sorted(newsWith(start, made)),
        );
      }),
    );
  });

  it("never makes something unread, and mutes what was chosen last", async () => {
    await fc.assert(
      fc.property(news, changes, (start, made) => {
        const shown = newsWith(start, made);
        const read = made.flatMap((change) =>
          change._tag === "readNews" ? change.ids : [],
        );
        expect(new Set(readOf(shown))).toEqual(
          new Set([...readOf(start), ...read]),
        );
        for (const each of ["sorties", "transfert"] as const) {
          const last = made.findLast(
            (change) => change._tag === "switchNews" && change.app === each,
          );
          expect(shown.muted.includes(each)).toBe(
            last?._tag === "switchNews"
              ? last.state === "muted"
              : start.muted.includes(each),
          );
        }
      }),
    );
  });
});
