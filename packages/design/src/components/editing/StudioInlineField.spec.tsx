import type { StudioInlineFieldProps } from "./StudioInlineField";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { StudioInlineField } from "./StudioInlineField";

const open = async (
  props: Partial<StudioInlineFieldProps> & { value: string },
) => {
  await cleanup();
  const kept: string[] = [];
  const screen = await render(
    <StudioInlineField
      label="Field"
      onKeep={(typed) => kept.push(typed)}
      onLeave={() => {}}
      {...props}
    />,
  );
  return { kept, field: screen.getByLabelText("Field") };
};

describe("a field in the place of a text", () => {
  it("keeps nothing when nobody typed, however a browser writes it", async () => {
    const time = fc
      .tuple(fc.nat(23), fc.nat(59), fc.constantFrom(0, 30))
      .map((parts) => parts.map((part) => `${part}`.padStart(2, "0")));
    await fc.assert(
      fc.asyncProperty(time, async (parts) => {
        const value = `2026-12-30T${parts.join(":")}`;
        const { kept } = await open({ value, type: "datetime-local" });
        await userEvent.keyboard("{Enter}");
        expect(kept).toEqual([]);
      }),
      { numRuns: 20 },
    );
  });

  it("has several lines where a text may, one more for each Shift and Enter", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (more) => {
        const { kept, field } = await open({ value: "One", lines: 4 });
        await field.fill("One");
        for (let i = 0; i < more; i++) {
          await userEvent.keyboard("{Shift>}{Enter}{/Shift}a");
        }
        expect(kept).toEqual([]);
        await userEvent.keyboard("{Enter}");
        expect(kept).toEqual([`One${"\na".repeat(more)}`]);
      }),
      { numRuns: 5 },
    );
  });
});
