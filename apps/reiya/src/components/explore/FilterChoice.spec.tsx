import * as fc from "fast-check";
import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { FilterChoice } from "./FilterChoice";

/** Names that a person can tell apart, each with an id of its own. */
const someChoices = fc
  .uniqueArray(fc.stringMatching(/^[a-z]{3,12}$/), {
    minLength: 1,
    maxLength: 6,
  })
  .map((names) => names.map((name) => ({ value: `id-${name}`, label: name })));

const draw = (
  choices: readonly { value: string; label: string }[],
  chosen?: string,
) => {
  const onChoose = vi.fn<(value: string | null) => void>();
  const shown = render(
    <FilterChoice
      any="Any one"
      choices={choices}
      chosen={chosen}
      label="Which"
      onChoose={onChoose}
    />,
  );
  return { onChoose, shown };
};

it("gives the id of what is chosen", async () => {
  const [choices] = await fc.sample(someChoices, { numRuns: 1 });
  for (const { value, label } of choices ?? []) {
    const { onChoose, shown } = draw(choices ?? []);
    const { getByRole, unmount } = await shown;
    await getByRole("combobox", { name: "Which" }).click();
    await getByRole("option", { name: label, exact: true }).click();
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(value);
    await unmount();
  }
});

it("goes back to any of them", async () => {
  const { onChoose, shown } = draw([{ value: "one", label: "One" }], "one");
  const { getByRole } = await shown;
  await getByRole("combobox", { name: "Which" }).click();
  await getByRole("option", { name: "Any one" }).click();
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(null);
});

it("is grey when there is nothing to choose", async () => {
  const { getByRole } = await draw([]).shown;
  await expect.element(getByRole("combobox", { name: "Which" })).toBeDisabled();
});
