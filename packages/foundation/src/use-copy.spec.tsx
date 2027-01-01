import * as fc from "fast-check";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { useCopy } from "./use-copy";

afterEach(() => vi.restoreAllMocks());

/** Whether the browser was asked before the click was over. */
function Copies({ text, onAsked }: { text: string; onAsked: () => void }) {
  const { copy, state } = useCopy();
  return (
    <>
      <button
        type="button"
        onClick={() => {
          copy(text);
          onAsked();
        }}
      >
        Copy
      </button>
      <output>{state._tag}</output>
    </>
  );
}

it("asks the browser within the click, and says how that went", async () => {
  await fc.assert(
    fc.asyncProperty(fc.string(), fc.boolean(), async (text, isOpen) => {
      await cleanup();
      const write = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockReset()
        .mockImplementation(() =>
          isOpen ? Promise.resolve() : Promise.reject(new Error("No")),
        );
      let asked: unknown[][] = [];
      const onAsked = () => (asked = [...write.mock.calls]);
      await render(<Copies onAsked={onAsked} text={text} />);
      await page.getByRole("button").click();
      expect(asked).toEqual([[text]]);
      await expect
        .element(page.getByRole("status"))
        .toHaveTextContent(isOpen ? "Copied" : "Refused");
    }),
    { numRuns: 5, endOnFailure: true },
  );
});
