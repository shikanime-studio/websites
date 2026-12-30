import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { FilterButton } from "./FilterBar";

describe("filter button", () => {
  it("reports the click", async () => {
    const onClick = vi.fn();
    const { getByRole } = await render(
      <FilterButton label="Characters" onClick={onClick} />,
    );

    await getByRole("button", { name: "Characters" }).click();

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("only shows the chevron when the filter has options", async () => {
    const { container, rerender } = await render(<FilterButton label="All" />);
    expect(container.querySelector("svg")).toBeNull();

    await rerender(<FilterButton label="All" hasDropdown />);
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("says which filter is on", async () => {
    const { getByRole } = await render(<FilterButton label="All" active />);

    await expect
      .element(getByRole("button", { name: "All", pressed: true }))
      .toBeVisible();
  });
});
