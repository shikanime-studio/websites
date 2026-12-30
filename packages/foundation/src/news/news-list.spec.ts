import type { NewsItem } from "@shikanime-studio/accounts-sdk/news";
import { siteOf } from "@shikanime-studio/sdk/site";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { byDay, pageOfNews, timeOf } from "./news-list";

const said = { title: "title", body: "body" };
const day = 24 * 60 * 60 * 1000;
const moment = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.getTime());

const itemAt = (toldAt: number, id: number): NewsItem => ({
  id: String(id),
  app: "sorties",
  words: { en: said, fr: said, ja: said },
  path: "/",
  toldAt,
  state: "new" as const,
});

const told = fc
  .tuple(moment, fc.array(fc.nat({ max: 5 * day })))
  .map(([now, ages]) => ({
    now,
    items: ages.map((age, id) => itemAt(now - age, id)),
  }));

describe("a list of news", () => {
  it("has each once, under the day it was told", async () => {
    await fc.assert(
      fc.property(told, ({ now, items }) => {
        const { today, earlier } = byDay(items, now);
        const isToday = ({ toldAt }: NewsItem) =>
          new Date(toldAt).toDateString() === new Date(now).toDateString();
        expect(today.every(isToday)).toBe(true);
        expect(earlier.some(isToday)).toBe(false);
        expect(
          [...today, ...earlier].sort((a, b) => Number(a.id) - Number(b.id)),
        ).toEqual(items);
      }),
    );
  });

  it("says the hour of today's, and the day of what is older", async () => {
    await fc.assert(
      fc.property(told, ({ now, items }) => {
        const { today, earlier } = byDay(items, now);
        for (const { toldAt } of today) {
          const at = new Date(toldAt);
          expect(timeOf(toldAt, now, "fr")).toBe(
            [at.getHours(), at.getMinutes()]
              .map((part) => String(part).padStart(2, "0"))
              .join(":"),
          );
        }
        for (const { toldAt } of earlier) {
          expect(timeOf(toldAt, now, "fr")).toContain(
            String(new Date(toldAt).getDate()),
          );
        }
      }),
    );
  });
});

describe("the page an item opens", () => {
  it("is in the app that told it, from any other", async () => {
    const app = fc.constantFrom("sorties" as const, "transfert" as const);
    const shownIn = fc.constantFrom(
      "accounts" as const,
      "fade" as const,
      "reiya" as const,
      "sorties" as const,
      "transfert" as const,
    );
    await fc.assert(
      fc.property(app, shownIn, fc.webPath(), (app, shownIn, path) => {
        const page = pageOfNews({ app, path }, shownIn);
        expect(page).toBe(app === shownIn ? path : siteOf(app) + path);
      }),
    );
  });
});
