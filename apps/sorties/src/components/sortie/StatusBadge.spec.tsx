import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { languages, messagesOf } from "@shikanime-studio/design/i18n";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { catalogs } from "../../i18n/messages";
import { SORTIE_STATUSES } from "../../lib/sortie/sortie";
import { StatusBadge } from "./StatusBadge";

describe("status badge", () => {
  it("names the stage, and has its light on until it is over", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...languages.map(({ code }) => code)),
        fc.constantFrom(...SORTIE_STATUSES),
        async (locale, status) => {
          await cleanup();
          const { container, getByText } = await render(
            <InternationalizationProvider
              locale={locale}
              messages={messagesOf(catalogs)}
            >
              <StatusBadge status={status} />
            </InternationalizationProvider>,
          );
          const words = catalogs[locale][`status.${status}`];
          await expect.element(getByText(words, { exact: true })).toBeVisible();
          expect(container.querySelector(".studio-led--off") !== null).toBe(
            status === "over",
          );
        },
      ),
    );
  });
});
