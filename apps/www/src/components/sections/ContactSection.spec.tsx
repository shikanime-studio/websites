import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { messages } from "../../i18n/messages";
import { ContactSection } from "./ContactSection";

describe("contact section", () => {
  it.each(languages)(
    "offers a way to write, and the legal pages, in $label",
    async ({ code }) => {
      const routeTree = createRootRoute({
        component: () => (
          <InternationalizationProvider locale={code}>
            <ContactSection language={code} />
          </InternationalizationProvider>
        ),
      });
      const history = createMemoryHistory();
      const router = createRouter({
        routeTree,
        history,
        trailingSlash: "preserve",
      });
      const { getByRole } = await render(<RouterProvider router={router} />);

      await expect
        .element(
          getByRole("heading", {
            name: new RegExp(`^${messages[code]["contact.title"]}`),
          }),
        )
        .toBeVisible();
      await expect
        .element(getByRole("link", { name: "contact@shikanime.studio" }))
        .toHaveAttribute("href", "mailto:contact@shikanime.studio");
      for (const page of legalPages) {
        const name = messages[code][`legal.${page}`];
        await expect
          .element(getByRole("link", { name, exact: true }))
          .toHaveAttribute("href", legalPath(page, code));
      }
    },
  );
});
