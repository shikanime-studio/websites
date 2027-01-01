import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useCopyText } from "../../hooks/useCopyText";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";

interface StartCommandProps {
  /** What to press after that. */
  next?: ReactNode;
}

/** How to start the program that connects Codex or Claude. */
export function StartCommand({ next }: StartCommandProps) {
  const t = useWords();
  const { command } = PAGE_POLICY.companion;
  const copy = useCopyText({
    copied: t("ask.companion.copied"),
    notCopied: t("ask.companion.notCopied"),
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="bg-muted min-w-0 p-2 text-xs break-all">{command}</code>
      <Button
        label={t("ask.companion.copy")}
        onClick={() => copy(command)}
        size="sm"
        variant="secondary"
      />
      {next}
    </div>
  );
}
