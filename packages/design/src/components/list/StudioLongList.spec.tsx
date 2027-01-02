import type { LongLists } from "../../usual";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { seekInLists } from "../../list/sought";
import { StudioLongList } from "./StudioLongList";

const drawing: LongLists = { whole: 20, beside: 0.5 };
const Window = 400;
const Gap = 8;

interface Shown {
  readonly count: number;
  readonly columns: number;
  /** How high each one is, one after the other and over again. */
  readonly heights: readonly number[];
  /** In a panel of its own, or on the page. */
  readonly inside: "page" | "panel";
}

const heightAt = ({ heights }: Shown, index: number) =>
  heights[index % heights.length] ?? 0;

function Listed(shown: Shown) {
  const { count, columns, inside } = shown;
  const isPanel = inside === "panel";
  return (
    <div
      data-testid="around"
      style={isPanel ? { height: Window, overflowY: "auto" } : {}}
    >
      <div style={{ height: 150 }}>Above</div>
      <StudioLongList
        aria-label="Numbers"
        drawing={drawing}
        items={Array.from({ length: count }, (_, index) => `n${index}`)}
        keyOf={(item) => item}
        mark={{ by: "data-number", as: (item) => item }}
      >
        {(item, place, index) => (
          <li
            {...place}
            data-number={item}
            style={{ height: heightAt(shown, index) }}
          >
            <button type="button">{item}</button>
          </li>
        )}
      </StudioLongList>
      <style>
        {`ul { display: grid; gap: ${Gap}px; margin: 0; padding: 0;
          list-style: none; grid-template-columns: repeat(${columns}, 1fr) }`}
      </style>
    </div>
  );
}

const shownLists = fc.record<Shown>({
  count: fc.integer({ min: 21, max: 900 }),
  columns: fc.integer({ min: 1, max: 5 }),
  heights: fc.array(fc.integer({ min: 20, max: 160 }), {
    minLength: 1,
    maxLength: 7,
  }),
  inside: fc.constantFrom("page", "panel"),
});

const frame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve));
  });

const scrollerOf = ({ inside }: Shown) =>
  inside === "panel"
    ? page.getByTestId("around").element()
    : document.documentElement;

const list = () => page.getByRole("list", { name: "Numbers" }).element();
const things = () =>
  Array.from(list().querySelectorAll("li[aria-posinset]"), (thing) => ({
    index: Number(thing.getAttribute("aria-posinset")) - 1,
    box: thing.getBoundingClientRect(),
  }));

/** What is between the top and the bottom of the window on the list. */
function sight(shown: Shown) {
  const scroller = scrollerOf(shown);
  const top =
    shown.inside === "panel" ? scroller.getBoundingClientRect().top : 0;
  return { top, bottom: top + scroller.clientHeight };
}

async function scrollTo(shown: Shown, top: number) {
  scrollerOf(shown).scrollTop = top;
  await frame();
  await frame();
}

async function show(shown: Shown) {
  await cleanup();
  await render(<Listed {...shown} />);
  await frame();
}

beforeEach(() => page.viewport(500, Window));

describe("a list that can grow", () => {
  it("has all that is in sight, and little of the rest", async () => {
    await fc.assert(
      fc.asyncProperty(
        shownLists,
        fc.double({ min: 0, max: 1, noNaN: true }),
        async (shown, share) => {
          await show(shown);
          const { scrollHeight } = scrollerOf(shown);
          await scrollTo(shown, share * scrollHeight);
          const { top, bottom } = sight(shown);
          const drawn = things();
          const first = drawn[0];
          const last = drawn.at(-1);
          expect(drawn).not.toHaveLength(0);
          // Nothing is missing at either end, unless the list ends there.
          if (first && first.index > 0) {
            expect(first.box.top).toBeLessThanOrEqual(top);
          }
          if (last && last.index < shown.count - 1) {
            expect(last.box.bottom).toBeGreaterThanOrEqual(bottom);
          }
          // Twice the window, and a row at each end.
          const rows = (2 * Window) / (20 + Gap) + 4;
          expect(drawn.length).toBeLessThan(
            Math.min(shown.count, rows * shown.columns) + shown.columns,
          );
        },
      ),
      { numRuns: 25 },
    );
  }, 60_000);

  it("moves what is in sight by as much as it is scrolled", async () => {
    await fc.assert(
      fc.asyncProperty(
        shownLists,
        fc.array(fc.integer({ min: -300, max: 300 }), { maxLength: 6 }),
        async (shown, steps) => {
          await show(shown);
          const scroller = scrollerOf(shown);
          await scrollTo(shown, scroller.scrollHeight / 2);
          for (const step of steps) {
            const before = new Map(
              things().map(({ index, box }) => [index, box.top]),
            );
            const from = scroller.scrollTop;
            scroller.scrollTop = from + step;
            const moved = scroller.scrollTop - from;
            await frame();
            await frame();
            const { top, bottom } = sight(shown);
            for (const { index, box } of things()) {
              const was = before.get(index);
              if (was === undefined || box.bottom < top || box.top > bottom) {
                continue;
              }
              expect(Math.abs(was - moved - box.top)).toBeLessThan(2);
            }
          }
        },
      ),
      { numRuns: 15 },
    );
  }, 60_000);

  it("comes to its end", async () => {
    await fc.assert(
      fc.asyncProperty(shownLists, async (shown) => {
        await show(shown);
        // Rows that weren't measured yet may make the list longer.
        for (const _ of [1, 2, 3, 4]) await scrollTo(shown, 1e7);
        expect(things().at(-1)?.index).toBe(shown.count - 1);
      }),
      { numRuns: 15 },
    );
  }, 60_000);

  it("is at the same place on the way back", async () => {
    await fc.assert(
      fc.asyncProperty(
        shownLists,
        fc.double({ min: 0, max: 1, noNaN: true }),
        async (shown, share) => {
          await show(shown);
          await scrollTo(shown, share * scrollerOf(shown).scrollHeight);
          const { scrollTop } = scrollerOf(shown);
          const before = things().map(({ index }) => index);
          await show(shown);
          // At once, as the router does it.
          scrollerOf(shown).scrollTop = scrollTop;
          await frame();
          await frame();
          expect(scrollerOf(shown).scrollTop).toBeCloseTo(scrollTop, 0);
          expect(things().map(({ index }) => index)).toEqual(before);
        },
      ),
      { numRuns: 15 },
    );
  }, 60_000);

  it("keeps what has the focus", async () => {
    const shown: Shown = {
      ...{ count: 500, columns: 2, heights: [60], inside: "page" },
    };
    await show(shown);
    await page.getByRole("button", { name: "n3", exact: true }).click();
    await scrollTo(shown, 6000);
    const pressed = page.getByRole("button", { name: "n3", exact: true });
    await expect.element(pressed).toHaveFocus();
    expect(things().length).toBeLessThan(60);
    await userEvent.tab();
    const next = page.getByRole("button", { name: "n4", exact: true });
    await expect.element(next).toHaveFocus();
    await expect.element(next).toBeInViewport();
  });

  it("draws what is sought, wherever it is", async () => {
    await fc.assert(
      fc.asyncProperty(shownLists, fc.nat(), async (shown, at) => {
        await show(shown);
        const id = `n${at % shown.count}`;
        seekInLists("data-number", id);
        await frame();
        const found = list().querySelector(`[data-number=${id}]`);
        found?.scrollIntoView({ block: "center" });
        await frame();
        await frame();
        await expect
          .element(page.getByRole("button", { name: id, exact: true }))
          .toBeInViewport();
      }),
      { numRuns: 12 },
    );
  }, 60_000);

  it("is drawn whole while it is short", async () => {
    await show({ count: 20, columns: 1, heights: [90], inside: "page" });
    expect(list().children).toHaveLength(20);
    expect(things()).toHaveLength(0);
    expect(list().getAttribute("style")).toBeNull();
  });
});
