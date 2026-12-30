import type { Difference, Release } from "../../lib/releases/releases";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useWords } from "../../i18n/messages";

/** One release: its name, when it was made, and what is new in it. */
export function ReleaseRow({
  difference,
  onOpen,
  release,
}: {
  difference: Difference | null;
  onOpen: () => void;
  release: Release;
}) {
  const t = useWords();
  const words = useReleaseWords();
  const date = new Date(release.createdAt).toLocaleString(
    formattingTag[useLanguage()],
    { dateStyle: "medium", timeStyle: "short" },
  );
  const title = words.title(release);
  return (
    <li>
      <button
        type="button"
        aria-label={t("release.open", { name: title })}
        className="hover:bg-muted flex w-full cursor-pointer flex-col gap-0.5 rounded-sm border-0 bg-transparent px-2 py-2 text-left"
        onClick={onOpen}
      >
        <span className="text-primary w-full truncate text-sm font-medium">
          {title}
        </span>
        <span className="text-secondary text-xs">{date}</span>
        <span className="text-secondary text-xs">
          {words.contents(release)}
        </span>
        {difference && (
          <span className="text-secondary text-xs">
            {words.difference(difference)}
          </span>
        )}
      </button>
    </li>
  );
}
