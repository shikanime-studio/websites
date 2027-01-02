import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { useScrollRow } from "./useScrollRow";

interface Tab {
  readonly id: string;
  readonly width: number;
}

function Row({ tabs, front }: { tabs: readonly Tab[]; front: number }) {
  const { isOver, row } = useScrollRow(`${front}`);
  return (
    <div
      {...row}
      data-over={isOver}
      style={{ display: "flex", width: 300, overflowX: "auto" }}
    >
      {tabs.map(({ id, width }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={index === front}
          style={{ flexShrink: 0, boxSizing: "border-box", width }}
        />
      ))}
    </div>
  );
}

const rows = fc
  .uniqueArray(
    fc.record({ id: fc.uuid(), width: fc.integer({ min: 20, max: 200 }) }),
    { minLength: 1, maxLength: 8, selector: ({ id }) => id },
  )
  .chain((tabs) =>
    fc.record({
      tabs: fc.constant(tabs),
      front: fc.nat({ max: tabs.length - 1 }),
    }),
  );

describe("useScrollRow", () => {
  it("shows the one in front, and says whether there are more", async () => {
    await fc.assert(
      fc.asyncProperty(rows, async ({ tabs, front }) => {
        await cleanup();
        const { container } = await render(<Row {...{ tabs, front }} />);
        const row = container.querySelector<HTMLElement>("[data-over]")!;
        const all = tabs.reduce((sum, { width }) => sum + width, 0);
        const isOver = all > 301;
        await expect.poll(() => row.dataset.over).toBe(`${isOver}`);
        expect(row.hasAttribute("data-studio-more")).toBe(isOver);
        await expect
          .poll(() => {
            const shown = row.getBoundingClientRect();
            const tab = row.children[front]!.getBoundingClientRect();
            return tab.left >= shown.left - 1 && tab.right <= shown.right + 1;
          })
          .toBe(true);
      }),
      { numRuns: 20 },
    );
  });
});
