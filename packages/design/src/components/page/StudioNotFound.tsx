import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useStudioWords } from "../../i18n/words";
import { PageShell } from "./PageShell";
import { StudioPageHeader } from "./StudioPageHeader";

/** The page of an address that has none: it says so, and leads home. */
export function StudioNotFound({
  title,
  body,
  children,
}: {
  /** The app's own words for it, in place of the shared ones. */
  title?: string;
  /** What may have happened, when the app knows better. */
  body?: string;
  /** Other ways on, beside the one home. */
  children?: ReactNode;
}) {
  const words = useStudioWords();
  return (
    <PageShell>
      <StudioPageHeader
        kicker={words.notFoundCode}
        lede={body ?? words.notFoundBody}
        title={title ?? words.notFound}
      />
      <div className="studio-page__ways">
        <Button href="/" label={words.notFoundHome} variant="primary" />
        {children}
      </div>
    </PageShell>
  );
}
