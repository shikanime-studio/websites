import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { languages, messagesOf } from "@shikanime-studio/design/i18n";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import { NotFound } from "./NotFound";

describe("not found page", () => {
  it.each(languages)("explains the dead end in $label", ({ code }) => {
    render(
      <InternationalizationProvider
        locale={code}
        messages={messagesOf(catalogs)}
      >
        <NotFound />
      </InternationalizationProvider>,
    );

    expect(
      screen.getByRole("heading", { name: catalogs[code]["notFound.title"] }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: catalogs[code].backHome })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
