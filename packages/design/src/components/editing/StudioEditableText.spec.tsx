import * as fc from "fast-check";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { StudioEditableText } from "./StudioEditableText";

const name = fc
  .string({ minLength: 1, maxLength: 20 })
  .filter((text) => text.trim() === text);
/** How someone stops typing, and whether that keeps what they typed. */
const ways = [
  { keeps: true, keys: "{Enter}" },
  { keeps: true, keys: "{Tab}" },
  { keeps: false, keys: "{Escape}" },
];

function Named({ first, kept }: { first: string; kept: string[] }) {
  const [value, setValue] = useState(first);
  const [isEditing, setIsEditing] = useState(false);
  return (
    <StudioEditableText
      label="Name"
      value={value}
      isEditing={isEditing}
      onEditingChange={setIsEditing}
      onKeep={(typed) => {
        kept.push(typed);
        setValue(typed);
      }}
    />
  );
}

describe("a text that can be changed", () => {
  it("has what was kept last, and tells of it once for each change", async () => {
    await fc.assert(
      fc.asyncProperty(
        name,
        fc.array(fc.tuple(name, fc.constantFrom(...ways)), { maxLength: 5 }),
        async (first, edits) => {
          await cleanup();
          const kept: string[] = [];
          const { container, getByRole } = await render(
            <Named first={first} kept={kept} />,
          );
          const field = getByRole("textbox", { name: "Name" });
          const expected: string[] = [];
          for (const [typed, { keeps, keys }] of edits) {
            await page
              .elementLocator(container.querySelector("span")!)
              .dblClick();
            await expect.element(field).toHaveFocus();
            await field.fill(typed);
            await userEvent.keyboard(keys);
            if (keeps && typed !== (expected.at(-1) ?? first))
              expected.push(typed);
            await expect.element(field).not.toBeInTheDocument();
            expect(container.textContent).toBe(expected.at(-1) ?? first);
          }
          expect(kept).toEqual(expected);
        },
      ),
      { numRuns: 15 },
    );
  });
});
