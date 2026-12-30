// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { StudioContextMenu } from "./StudioContextMenu";

const things = ["Autumn", "Spring", "Winter"];

afterEach(cleanup);

describe("a menu around many things", () => {
  it("opens only on what it is for, and does what is chosen there", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.constantFrom(...things)),
        fc.constantFrom(...things),
        async (known, pressed) => {
          const done: string[] = [];
          let aimed = "";
          render(
            <StudioContextMenu
              label="More"
              aim={({ textContent }) => {
                aimed = textContent ?? "";
                return known.includes(aimed);
              }}
              items={[
                { label: "Open", onClick: () => done.push(aimed) },
                { type: "divider" },
                { label: "Delete", onClick: () => done.push("deleted") },
              ]}
            >
              {things.map((thing) => (
                <button key={thing} type="button">
                  {thing}
                </button>
              ))}
            </StudioContextMenu>,
          );
          const isShown = fireEvent.contextMenu(screen.getByText(pressed));
          // The browser's own menu comes where this one does not.
          expect(isShown).toBe(!known.includes(pressed));
          const item = screen.queryByText("Open");
          expect(item !== null).toBe(known.includes(pressed));
          if (item) fireEvent.click(item);
          await Promise.resolve();
          expect(done).toEqual(item ? [pressed] : []);
          cleanup();
        },
      ),
      { numRuns: 25 },
    );
  });

  it("leaves a finger alone where that does something else", () => {
    for (const finger of ["opens", "ignored"] as const) {
      render(
        <StudioContextMenu
          label="More"
          finger={finger}
          items={[{ label: "Open" }]}
        >
          <button type="button">Autumn</button>
        </StudioContextMenu>,
      );
      const thing = screen.getByText("Autumn");
      fireEvent.pointerDown(thing, { pointerType: "touch" });
      fireEvent.contextMenu(thing);
      expect(screen.queryByText("Open") !== null).toBe(finger === "opens");
      cleanup();
    }
  });
});
