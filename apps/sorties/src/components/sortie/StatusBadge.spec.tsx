import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { languages, messagesOf } from "@shikanime-studio/design/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import { SORTIE_STATUSES } from "../../lib/sortie/sortie";
import { StatusBadge } from "./StatusBadge";

describe("status badge", () => {
  it("names the stage, and has its light on until it is over", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...languages.map(({ code }) => code)),
        fc.constantFrom(...SORTIE_STATUSES),
        (locale, status) => {
          const { container } = render(
            <InternationalizationProvider
              locale={locale}
              messages={messagesOf(catalogs)}
            >
              <StatusBadge status={status} />
            </InternationalizationProvider>,
          );
          const words = catalogs[locale][`status.${status}`];
          expect(screen.getByText(words)).toBeInTheDocument();
          expect(container.querySelector(".studio-led--off") !== null).toBe(
            status === "over",
          );
          cleanup();
        },
      ),
    );
  });
});
