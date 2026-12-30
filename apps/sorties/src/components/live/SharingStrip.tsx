import { Button } from "@astryxdesign/core/Button";
import { StudioLight } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Below the header and the path while the rest is out of sight: nobody shares unaware. */
export function SharingStrip({ onStop }: { onStop: () => void }) {
  const t = useWords();
  return (
    <div
      className="border-border bg-body fixed inset-x-0 top-[calc(env(safe-area-inset-top)+var(--studio-header-height)+var(--studio-path-height)+2px)] z-10 flex items-center justify-between gap-3 border-b px-4 py-2"
      role="status"
    >
      <span className="flex items-center gap-2 text-sm">
        <StudioLight state="running" />
        {t("live.sharing")}
      </span>
      <Button
        label={t("live.stop")}
        onClick={onStop}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
