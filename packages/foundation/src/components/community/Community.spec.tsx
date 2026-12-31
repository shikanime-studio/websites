import { studioContact, studioDiscord } from "@shikanime-studio/design";
import { expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Community } from "./Community";

it("leads to Discord, and to an address for what is private", async () => {
  const page = await render(<Community />);
  await expect
    .element(page.getByRole("link", { name: /Discord/ }))
    .toHaveAttribute("href", studioDiscord);
  await expect
    .element(page.getByRole("link", { name: studioContact }))
    .toHaveAttribute("href", `mailto:${studioContact}`);
});
