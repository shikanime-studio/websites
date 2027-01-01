import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** On, and with nothing on its way: the switch says it, and no line does. */
export async function expectSynced(
  place: Page | Locator,
  options: { timeout?: number } = {},
) {
  await expect(
    place.getByRole("switch", { name: "Sync with Boites" }),
  ).toBeChecked(options);
  await expect(place.getByRole("status", { name: "Sync progress" })).toBeEmpty(
    options,
  );
}
