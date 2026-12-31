import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

/** Someone made up, new in each run. */
export const somebody = () => ({
  sub: randomUUID(),
  name: "Aiko",
  email: `aiko@${randomUUID()}.example.com`,
  email_verified: true,
});

/** Writes a shoot in the window for a new project, which is open. */
export async function fillShoot(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog
    .getByRole("switch", { name: "This is a photoshoot" })
    .click({ force: true });
  await dialog
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Figures");
  const characters = dialog.getByRole("combobox", { name: "Characters" });
  for (const name of ["Miku", "Rin"]) {
    await characters.fill(name);
    await characters.press("Enter");
  }
  const who = dialog.getByLabel("Add someone by name or email");
  for (const name of ["Haru", "Ren"]) {
    await who.fill(name);
    await who.press("Enter");
  }
}
