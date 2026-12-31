import type { OpenLegalPage } from "../../legal/legal-texts";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { ownLegalPath } from "@shikanime-studio/design/legal";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { LegalReading } from "./LegalReading";

/** A legal page inside an app, at `/legal/terms`. */
export function LegalPage(open: OpenLegalPage) {
  const router = useRouter();
  const language = useLanguage();
  // The header changes the language without leaving the page.
  useEffect(() => {
    if (language !== open.language) void router.invalidate();
  }, [language, open.language, router]);
  return <LegalReading {...open} pathOf={ownLegalPath} />;
}
