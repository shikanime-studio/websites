import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATALOGS, LANGUAGES } from "../i18n/messages";
import { isFinal, SORTIE_STATUSES, statusKey } from "../lib/sortie";
import { StatusBadge } from "./StatusBadge";

describe("status badge", () => {
  it("names the stage, and has its light on until nothing is left to do", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...LANGUAGES.map(({ code }) => code)),
        fc.constantFrom("shoot" as const, "outing" as const),
        fc.constantFrom(...SORTIE_STATUSES),
        (locale, kind, status) => {
          const { container } = render(
            <InternationalizationProvider locale={locale} messages={CATALOGS}>
              <StatusBadge kind={kind} status={status} />
            </InternationalizationProvider>,
          );
          const words = CATALOGS[locale][statusKey(kind, status)];
          expect(screen.getByText(words.defaultMessage)).toBeInTheDocument();
          expect(container.querySelector(".studio-led--off") !== null).toBe(
            isFinal(kind, status),
          );
          cleanup();
        },
      ),
    );
  });
});
