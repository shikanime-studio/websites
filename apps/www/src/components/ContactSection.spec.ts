import { languages } from "@shikanime-studio/design/i18n/languages";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import { messages } from "../i18n/messages";
import ContactSection from "./ContactSection.astro";

describe("contact section", () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it.each(languages)("offers a contact route and the current year in $label", async ({ code }) => {
    const html = await container.renderToString(ContactSection, {
      props: { language: code },
    });

    expect(html).toContain("mailto:contact@shikanime.studio");
    expect(html).toContain(messages[code]["contact.title"]);
    expect(html).toContain(String(new Date().getFullYear()));
  });
});
