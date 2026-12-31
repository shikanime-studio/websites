import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { StudioContextMenu } from "./StudioContextMenu";

const things = ["Autumn", "Spring", "Winter"];

/** The last time that a menu was asked for. */
let asked: Event | undefined;
const watch = (event: Event) => {
  asked = event;
};
beforeAll(() => {
  window.addEventListener("contextmenu", watch, { capture: true });
});
afterAll(() => {
  window.removeEventListener("contextmenu", watch, { capture: true });
});

describe("a menu around many things", () => {
  it("opens only on what it is for, and does what is chosen there", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.constantFrom(...things)),
        fc.constantFrom(...things),
        async (known, pressed) => {
          await cleanup();
          const done: string[] = [];
          let aimed = "";
          const page = await render(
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
          const isKnown = known.includes(pressed);
          await page.getByText(pressed).click({ button: "right" });
          // The browser's own menu comes where this one does not.
          expect(asked?.defaultPrevented).toBe(isKnown);
          const item = page.getByText("Open");
          if (isKnown) await item.click();
          else await expect.element(item).not.toBeInTheDocument();
          await expect.poll(() => done).toEqual(isKnown ? [pressed] : []);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("leaves a finger alone where that does something else", async () => {
    for (const finger of ["opens", "ignored"] as const) {
      await cleanup();
      const page = await render(
        <StudioContextMenu
          label="More"
          finger={finger}
          items={[{ label: "Open" }]}
        >
          <button type="button">Autumn</button>
        </StudioContextMenu>,
      );
      // The browser is one of a computer, which has no finger to press with.
      const thing = page.getByText("Autumn").element();
      const pressed = { bubbles: true, cancelable: true };
      thing.dispatchEvent(
        new PointerEvent("pointerdown", { ...pressed, pointerType: "touch" }),
      );
      thing.dispatchEvent(new MouseEvent("contextmenu", pressed));
      // Neither gives way to the menu of the browser.
      expect(asked?.defaultPrevented).toBe(true);
      const item = page.getByText("Open");
      if (finger === "opens") await expect.element(item).toBeVisible();
      else await expect.element(item).not.toBeInTheDocument();
    }
  });
});
