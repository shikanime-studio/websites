import type {
  Difference,
  Release,
  ReleaseLink,
} from "../../lib/releases/releases";
import { StudioContextMenu, StudioInlineField } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Eye, PencilLine } from "lucide-react";
import { useState } from "react";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useRenameRelease } from "../../hooks/releases/useRenameRelease";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";

/** One release: its name, when it was made, and what is new in it. */
export function ReleaseRow({
  difference,
  link,
  onOpen,
  release,
}: {
  difference: Difference | null;
  /** The latest one that still works. */
  link: ReleaseLink | undefined;
  onOpen: () => void;
  release: Release;
}) {
  const t = useWords();
  const words = useReleaseWords();
  const { rename } = useRenameRelease(release);
  const [mode, setMode] = useState<"shown" | "renamed">("shown");
  const date = new Date(release.createdAt).toLocaleString(
    formattingTag[useLanguage()],
    { dateStyle: "medium", timeStyle: "short" },
  );
  const title = words.title(release);
  const open = t("release.open", { name: title });
  return (
    <li>
      <StudioContextMenu
        label={t("release.more", { name: title })}
        items={menuOf([
          { label: open, icon: Eye, run: onOpen },
          {
            label: t("release.rename"),
            icon: PencilLine,
            run: () => setMode("renamed"),
          },
        ])}
      >
        {mode === "renamed" && (
          <div className="flex px-2 text-sm">
            <StudioInlineField
              label={t("release.name")}
              value={release.name ?? ""}
              onKeep={(name) => void rename(name)}
              onLeave={() => setMode("shown")}
            />
          </div>
        )}
        <button
          type="button"
          aria-label={open}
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
          <span className="text-secondary text-xs">
            {link ? words.until(link) : t("release.noLink")}
          </span>
        </button>
      </StudioContextMenu>
    </li>
  );
}
