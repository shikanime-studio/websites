import { currentLanguage } from "@shikanime-studio/design/i18n";
import { legalAddress } from "@shikanime-studio/design/legal";
import { createFileRoute, redirect } from "@tanstack/react-router";

/** The old address of Reiya's own notice. Every app now shares one. */
export const Route = createFileRoute("/privacy-notices")({
  beforeLoad: () => {
    throw redirect({
      href: legalAddress("privacy", currentLanguage()),
      statusCode: 302,
    });
  },
});
