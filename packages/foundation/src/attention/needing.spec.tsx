import type { Lack } from "./lack";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { needing } from "./needing";
import { useTroubles } from "./use-attention";

const word = fc.stringMatching(/^[a-z]{4,9}$/);
const lack: fc.Arbitrary<Lack> = fc.oneof(
  fc.constant(undefined),
  fc.constant("unknown" as const),
  fc
    .record({
      kind: fc.constantFrom("wrong" as const, "toSetUp" as const),
      label: word,
      what: word,
    })
    .filter(({ label, what }) => label !== what),
);

/** What the warning sign of the header has to tell. */
function Told() {
  return <output>{useTroubles().map(({ what }) => what)}</output>;
}

it("greys a tool by the first need that is missing, with why", async () => {
  await fc.assert(
    fc.asyncProperty(lack, lack, async (one, other) => {
      await cleanup();
      const Needing = needing({ one: () => one, other: () => other });
      await render(
        <>
          <Needing of={["one", "other"]}>
            {({ isDisabled = false, ...off }) => (
              <button {...off} disabled={isDisabled} type="button">
                tool
              </button>
            )}
          </Needing>
          <Told />
        </>,
      );
      const first = one ?? other;
      const tool = page.getByRole("button", { name: "tool", exact: true });
      const told = page.getByRole("status");
      await (first === undefined
        ? expect.element(tool).toBeEnabled()
        : expect.element(tool).toBeDisabled());
      if (typeof first !== "object") {
        await expect.element(told).toBeEmptyDOMElement();
        expect(page.getByRole("button").elements()).toHaveLength(1);
        return;
      }
      await expect.element(tool).toHaveAccessibleDescription(first.what);
      // What is missing may hold the word of the key that mends it.
      await expect
        .element(page.getByText(first.label, { exact: true }))
        .toBeVisible();
      // What only waits to be set up is not wrong.
      await expect
        .element(told)
        .toHaveTextContent(first.kind === "wrong" ? first.what : /^$/);
    }),
    { numRuns: 25, endOnFailure: true },
  );
});

it("lets a tool say it in words of its own", async () => {
  await fc.assert(
    fc.asyncProperty(word, word, async (common, own) => {
      await cleanup();
      const Needing = needing({ one: () => ({ label: "off", what: common }) });
      await render(
        <Needing of="one" say={{ one: { what: own } }}>
          {({ isDisabled: _, ...off }) => (
            <button {...off} type="button">
              tool
            </button>
          )}
        </Needing>,
      );
      await expect
        .element(page.getByRole("button", { name: "tool", exact: true }))
        .toHaveAccessibleDescription(own);
    }),
    { numRuns: 5, endOnFailure: true },
  );
});
