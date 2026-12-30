// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { StudioEditableText } from "./StudioEditableText";

const name = fc
  .string({ minLength: 1, maxLength: 20 })
  .filter((text) => text.trim() === text);
/** How someone stops typing, and whether that keeps what they typed. */
const ways = [
  {
    keeps: true,
    leave: (field: HTMLElement) => fireEvent.keyDown(field, { key: "Enter" }),
  },
  { keeps: true, leave: (field: HTMLElement) => fireEvent.blur(field) },
  {
    keeps: false,
    leave: (field: HTMLElement) => fireEvent.keyDown(field, { key: "Escape" }),
  },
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

afterEach(cleanup);

describe("a text that can be changed", () => {
  it("has what was kept last, and tells of it once for each change", async () => {
    await fc.assert(
      fc.property(
        name,
        fc.array(fc.tuple(name, fc.constantFrom(...ways)), { maxLength: 5 }),
        (first, edits) => {
          const kept: string[] = [];
          const { container } = render(<Named first={first} kept={kept} />);
          const expected: string[] = [];
          for (const [typed, { keeps, leave }] of edits) {
            fireEvent.doubleClick(container.querySelector("span")!);
            const field = screen.getByRole("textbox", { name: "Name" });
            expect(document.activeElement).toBe(field);
            fireEvent.change(field, { target: { value: typed } });
            leave(field);
            if (keeps && typed !== (expected.at(-1) ?? first))
              expected.push(typed);
            expect(screen.queryByRole("textbox")).toBeNull();
            expect(container.textContent).toBe(expected.at(-1) ?? first);
          }
          expect(kept).toEqual(expected);
          cleanup();
        },
      ),
      { numRuns: 40 },
    );
  });
});
