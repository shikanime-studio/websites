import type { Part } from "../../tiles/grid";
import type { Placed } from "../../tiles/grid-boxes";
import type { GridChange } from "../../tiles/grid-changes";
import type { PanelSpot } from "../../tiles/panels";
import * as fc from "fast-check";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { grids, panelLists } from "../../testings/grids";
import {
  complete,
  frontOf,
  holdsPreview,
  mend,
  only,
  spaceOf,
} from "../../tiles/grid";
import { changeGrid } from "../../tiles/grid-changes";
import { FoldedAttribute, TabAttribute } from "../../tiles/marks";
import { PreviewId } from "../../tiles/panels";
import { StudioTiles } from "./StudioTiles";
import "../../tiles.css";

const Preview: PanelSpot = {
  ...{ id: PreviewId, side: "right", order: 0, stretch: 0 },
  ...{ width: 0, height: 0 },
};

const Notice = "Something is wrong.";

/** Grids of panels that there are, with the preview as one of them. */
const arranged = fc.tuple(grids, panelLists).map(([stored, some]) => {
  const panels = [...some.filter(({ id }) => id !== PreviewId), Preview];
  const seen = new Set(panels.map(({ id }) => id));
  return { grid: only(complete(mend(stored), panels), seen), panels };
});

/** What an app knows of its tiles. */
interface Known {
  grid: Part;
  placed: Placed | null;
}

/** What a panel of several parts has in the row, in place of its name. */
const OwnTabs = ["One", "Two"];
const ownTabs = (isFront: boolean) =>
  OwnTabs.map((name, at) => (
    <button
      key={name}
      aria-selected={isFront && at === 0}
      className="studio-tiles__own"
      role="tab"
      type="button"
    >
      {name}
    </button>
  ));

/** An app that keeps the grid, and tells what it knows. */
function Arranged({
  start,
  panels,
  inParts,
  onGrid,
  onPlaced,
  wrongIn,
}: {
  start: Part;
  panels: readonly PanelSpot[];
  inParts: readonly string[];
  onGrid: (grid: Part) => void;
  onPlaced: (placed: Placed | null) => void;
  /** The panel that something is wrong in. */
  wrongIn: string | undefined;
}) {
  const [grid, setGrid] = useState(start);
  const change = (next: GridChange) => {
    const after = changeGrid(grid, next, panels);
    setGrid(after);
    onGrid(after);
  };
  return (
    <div style={{ display: "flex", width: 1200, height: 800 }}>
      <StudioTiles
        panels={panels.map((one) => ({
          ...{ ...one, name: `Panel ${one.id}`, icon: <svg /> },
          ...(inParts.includes(one.id) && { tabs: ownTabs }),
          trouble:
            one.id === wrongIn
              ? { said: Notice, notice: <p>{Notice}</p> }
              : undefined,
        }))}
        grid={grid}
        onChange={change}
        renderPanel={(id) => <p>{`In ${id}`}</p>}
        onPlaced={onPlaced}
      />
    </div>
  );
}

const show = async (
  grid: Part,
  panels: readonly PanelSpot[],
  {
    inParts = [],
    wrongIn,
  }: { inParts?: readonly string[]; wrongIn?: string } = {},
) => {
  await cleanup();
  const known: Known = { grid, placed: null };
  await render(
    <Arranged
      start={grid}
      panels={panels}
      inParts={inParts}
      wrongIn={wrongIn}
      onGrid={(now) => {
        known.grid = now;
      }}
      onPlaced={(placed) => {
        known.placed = placed;
      }}
    />,
  );
  // It has no size until the browser has told it.
  await expect.poll(() => known.placed?.spaces[0]?.box.width).toBeTruthy();
  await expect.element(page.getByText(/^In /).first()).toBeInTheDocument();
  return known;
};

/** The panels in front of the tiles that are open, by what is in them. */
const inFront = () =>
  Array.from(
    document.querySelectorAll(".studio-tiles__content p"),
    (one) => one.textContent,
  ).toSorted();
const openIn = ({ placed }: Known) =>
  (placed?.spaces ?? [])
    .filter(({ look }) => look === "open")
    .map(({ space }) => `In ${frontOf(space)}`)
    .toSorted();

const notices = () =>
  Array.from(
    document.querySelectorAll(".studio-tiles__notice"),
    (one) => one.textContent,
  );

const signs = () =>
  Array.from(document.querySelectorAll(".studio-warning-icon"));
/** The panel whose title a sign is in. */
const panelOf = (sign: Element) =>
  sign
    .closest(`[${TabAttribute}], [${FoldedAttribute}]`)
    ?.getAttributeNames()
    .filter((name) => name === TabAttribute || name === FoldedAttribute)
    .map((name) => sign.closest(`[${name}]`)?.getAttribute(name))[0];

describe("the tiles", () => {
  it("show what is in front of each open tile, and tell where all are", async () => {
    await fc.assert(
      fc.asyncProperty(arranged, async ({ grid, panels }) => {
        const known = await show(grid, panels);
        expect(inFront()).toEqual(openIn(known));
      }),
      { numRuns: 15, endOnFailure: true },
    );
  });

  it("fold a panel to a key that opens it again", async () => {
    await fc.assert(
      fc.asyncProperty(arranged, fc.nat(), async ({ grid, panels }, pick) => {
        const fronts = panels
          .map(({ id }) => spaceOf(grid, id))
          .filter((space) => space !== undefined)
          .filter((space) => !holdsPreview(space) && !space.isFolded);
        const id = frontOf(
          fronts[pick % Math.max(1, fronts.length)] ?? {
            ...{ _tag: "space", panels: [] },
          },
        );
        fc.pre(id !== undefined);
        const known = await show(grid, panels);
        const key = (name: string) =>
          page.getByRole("button", { name, exact: true });

        await userEvent.click(key(`Hide Panel ${id}`));
        await expect.element(key(`Show Panel ${id}`)).toBeInTheDocument();
        expect(spaceOf(known.grid, id)?.isFolded).toBe(true);
        expect(inFront()).toEqual(openIn(known));

        await userEvent.click(key(`Show Panel ${id}`));
        await expect.element(key(`Hide Panel ${id}`)).toBeInTheDocument();
        expect(inFront()).toEqual(openIn(known));
      }),
      { numRuns: 6, endOnFailure: true },
    );
  });

  it("have the tabs of a panel in their own row, and never a second one", async () => {
    await fc.assert(
      fc.asyncProperty(arranged, fc.nat(), async ({ grid, panels }, pick) => {
        const { id } = panels[pick % panels.length] ?? Preview;
        await show(grid, panels, { inParts: [id] });
        for (const tile of Array.from(document.querySelectorAll("section")))
          expect(
            tile.querySelectorAll("[role=tablist]").length,
          ).toBeLessThanOrEqual(1);
        const own = Array.from(document.querySelectorAll(".studio-tiles__own"));
        const space = spaceOf(grid, id);
        // What holds the preview stays open, even where it was folded before.
        const isOpen =
          space !== undefined && (holdsPreview(space) || !space.isFolded);
        expect(own).toHaveLength(isOpen ? OwnTabs.length : 0);
        for (const tab of own)
          expect(tab.closest("[role=tablist]")).not.toBeNull();
      }),
      { numRuns: 10, endOnFailure: true },
    );
  });

  it("mark the title of a panel in trouble, and say it in the panel", async () => {
    await fc.assert(
      fc.asyncProperty(arranged, fc.nat(), async ({ grid, panels }, pick) => {
        const placed = panels.filter((one) => spaceOf(grid, one.id));
        const { id } = placed[pick % placed.length] ?? Preview;
        const known = await show(grid, panels, { wrongIn: id });
        await expect.poll(() => signs().map(panelOf)).toEqual([id]);
        // In the panel alone: the bubble of a folded title may say it too.
        expect(notices()).toEqual(
          openIn(known).includes(`In ${id}`) ? [Notice] : [],
        );
      }),
      { numRuns: 15, endOnFailure: true },
    );
  });

  it("are gone for the app once they are gone", async () => {
    const known = await show(
      { _tag: "space", panels: [PreviewId] },
      ...([[Preview]] as const),
    );
    await cleanup();
    expect(known.placed).toBeNull();
  });
});
