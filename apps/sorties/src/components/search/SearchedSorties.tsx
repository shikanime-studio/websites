import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useLocale } from "@astryxdesign/core/i18n";
import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { page } from "@shikanime-studio/foundation/pointing";
import { FullText } from "@shikanime-studio/std";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { CalendarDays } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { sortiesAtom } from "../../lib/atoms";
import { formatSortieDate } from "../../lib/format";

/** What the search finds in Sorties: those that someone is on. */
export function SearchedSorties({ children }: SearchedProps) {
  return useStudioUser() ? <OwnSorties>{children}</OwnSorties> : children([]);
}

function OwnSorties({ children }: SearchedProps) {
  const t = useWords();
  const language = useLocale();
  const navigate = useNavigate();
  const sorties = getOrElse(useAtomValue(sortiesAtom), () => []);
  return children(
    sorties.map(({ id, title, shareToken, startsLocal, ...sortie }) => ({
      ...{ id: `sortie:${id}`, group: t("start.list"), label: title },
      text: FullText.read(
        [sortie.locationAddress, ...sortie.guests.map(({ name }) => name)]
          .filter(Boolean)
          .join(", "),
      ),
      detail: [
        sortie.locationName,
        startsLocal && formatSortieDate(startsLocal, language),
      ]
        .filter(Boolean)
        .join(" · "),
      icon: <CalendarDays />,
      where: [page(`/s/${shareToken}`), page("/")],
      run: () =>
        void navigate({
          to: "/s/$token",
          params: { token: shareToken },
          search: {},
        }),
    })),
  );
}
