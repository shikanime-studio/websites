import type { ConventionOutlineType } from "@shikanime-studio/reiya-sdk/contract";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { StudioLongList } from "@shikanime-studio/design/list";
import { RouterLink } from "@shikanime-studio/design/router";
import { MapPin } from "lucide-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { conventionAddress, daysText } from "../../lib/conventions";

/** Conventions to go to, each with its days and place. */
export function ConventionLines({
  conventions,
  title,
}: {
  conventions: readonly ConventionOutlineType[];
  title: string;
}) {
  const id = useId();
  if (conventions.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 className="studio-heading text-lg" id={id}>
        {title}
      </h2>
      <StudioLongList
        aria-labelledby={id}
        className="flex flex-col gap-2"
        items={conventions}
        keyOf={({ slug }) => slug}
      >
        {(convention, place) => (
          <li {...place}>
            <ConventionLine convention={convention} />
          </li>
        )}
      </StudioLongList>
    </section>
  );
}

function ConventionLine({
  convention: { days, name, place, slug },
}: {
  convention: ConventionOutlineType;
}) {
  const t = useWords();
  const tag = formattingTag[useLanguage()];
  return (
    <RouterLink
      className="border-border hover:border-primary flex items-center gap-3 border p-3 transition-colors"
      href={conventionAddress(slug)}
    >
      <MapPin aria-hidden className="h-4 w-4 shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{name}</span>
        <span className="text-secondary text-sm">
          {days ? daysText(days, tag) : t("convention.daysTbd")}
          {" · "}
          {place ?? t("artist.online")}
        </span>
      </span>
    </RouterLink>
  );
}
