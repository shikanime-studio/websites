import type { ReactNode } from "react";
import type { Catalogs } from "./catalogs";
import type { Language } from "./languages";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { rootRouteId, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef } from "react";
import { messagesOf } from "./catalogs";
import { useLanguage } from "./current";

/** Gives an app, and Astryx's own parts in it, the words of the reader. */
export function StudioI18n({
  catalogs,
  children,
}: {
  catalogs: Catalogs;
  children: ReactNode;
}) {
  const language = useLanguage();
  const router = useRouter();
  const shownRef = useRef<Language>(language);
  const messages = useMemo(() => messagesOf(catalogs), [catalogs]);

  // The title of the page is made by the router, which has to make it again.
  useEffect(() => {
    if (shownRef.current === language) return;
    shownRef.current = language;
    void router.invalidate({
      filter: ({ routeId }) => routeId === rootRouteId,
    });
  }, [language, router]);

  return (
    <InternationalizationProvider locale={language} messages={messages}>
      {children}
    </InternationalizationProvider>
  );
}
