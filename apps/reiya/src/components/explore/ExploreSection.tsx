import type { ReactNode } from "react";
import type { Kind } from "../../lib/kinds";
import { RouterLink } from "@shikanime-studio/design/router";
import { ArrowRight } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface ExploreSectionProps {
  title: string;
  kind: Kind;
  /** What the link there says, when not that it shows them all. */
  more?: string;
  children: ReactNode;
}

/** One kind of things on Explore, with the way to all of them. */
export function ExploreSection({
  title,
  kind,
  more,
  children,
}: ExploreSectionProps) {
  const t = useWords();
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 studio-heading text-xl">
          {title}
        </h2>
        <RouterLink
          href={`/explore?type=${kind}`}
          className="flex min-h-10 items-center gap-1 text-right text-sm font-semibold text-primary transition-colors hover:text-secondary"
        >
          {more ?? t("viewAll")}
          <ArrowRight className="h-3 w-3 shrink-0" />
        </RouterLink>
      </div>
      {children}
    </section>
  );
}
