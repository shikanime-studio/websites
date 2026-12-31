import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { StudioFilePicker } from "./StudioFilePicker";

const lists = fc.uniqueArray(fc.stringMatching(/^[a-z]{1,8}\.txt$/), {
  ...{ minLength: 1, maxLength: 4 },
});

const show = async () => {
  await cleanup();
  const onPick = vi.fn<(files: readonly File[]) => void>();
  await render(
    <StudioFilePicker label="Add" fieldLabel="Files to add" onPick={onPick} />,
  );
  return onPick;
};
const field = () => page.getByLabelText("Files to add");

describe("the file picker", () => {
  it("hands over what is picked, and the same files again", async () => {
    await fc.assert(
      fc.asyncProperty(lists, async (names) => {
        const onPick = await show();
        const files = names.map((name) => new File([name], name));
        await userEvent.upload(field(), files);
        await userEvent.upload(field(), files);
        const picked = onPick.mock.calls.map(([some]) =>
          some.map(({ name }) => name),
        );
        expect(picked).toEqual([names, names]);
      }),
      { numRuns: 5, endOnFailure: true },
    );
  });

  it("asks the browser for files when it is pressed", async () => {
    await show();
    const opened = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockReturnValue();
    await userEvent.click(page.getByRole("button", { name: "Add" }));
    expect(opened).toHaveBeenCalledOnce();
    opened.mockRestore();
  });
});
