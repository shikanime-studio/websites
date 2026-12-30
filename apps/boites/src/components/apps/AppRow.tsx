import type { Apps } from "@shikanime-studio/boites-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { studioApps, StudioMark } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import { useWords } from "../../i18n/messages";

/** One app. Its files are shown in the app itself, in its own way. */
export function AppRow({ app, used }: Apps[number]) {
  const t = useWords();
  const language = useLanguage();
  const known = studioApps.find(({ name }) => name.toLowerCase() === app);
  const name = known?.name ?? app;
  return (
    <li className="border-border bg-body flex min-w-0 items-center gap-3 border p-3">
      <StudioMark app={app} size={24} />
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate text-sm">{name}</span>
        <span className="text-secondary font-mono text-xs">
          {FileSize.format(used, language)}
        </span>
      </span>
      {known ? (
        <Button
          href={known.href}
          label={t("apps.open", { name })}
          size="sm"
          variant="secondary"
        />
      ) : null}
    </li>
  );
}
