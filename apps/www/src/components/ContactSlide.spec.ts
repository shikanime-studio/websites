import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import ContactSlide from "./ContactSlide.astro";

describe("contact slide", () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it("offers a contact route and the current year", async () => {
    const html = await container.renderToString(ContactSlide);

    expect(html).toContain("mailto:contact@shikanime.studio");
    expect(html).toContain(String(new Date().getFullYear()));
  });
});
