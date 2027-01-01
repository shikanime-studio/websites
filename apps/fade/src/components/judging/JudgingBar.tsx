import type { ReactNode } from "react";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Undo2, ZoomIn } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { closeSpotAtom, Middle } from "../../lib/judging/close-atoms";

/** Under the photos, for a thumb: one step back, what goes on, and up close. */
export function JudgingBar({
  says,
  onUndo,
  children,
}: {
  says: string;
  /** Without it, there is nothing to take back. */
  onUndo: (() => void) | undefined;
  children?: ReactNode;
}) {
  const t = useWords();
  const [spot, setSpot] = useAtom(closeSpotAtom);
  const status = (
    <div role="status">
      <Text type="supporting">{says}</Text>
    </div>
  );
  return (
    <div
      role="group"
      aria-label={t("judge")}
      className="bg-surface border-border flex shrink-0 flex-col items-center gap-1 border-t px-2 py-2"
    >
      {children && status}
      <div className="flex w-full items-center justify-between gap-2">
        <StudioIconButton
          icon={<Undo2 aria-hidden className="h-4 w-4" />}
          isDisabled={!onUndo}
          label={t("judge.undo")}
          onClick={() => onUndo?.()}
          variant="ghost"
        />
        <div className="flex min-w-0 items-center gap-2">
          {children ?? status}
        </div>
        <ToggleButton
          icon={<ZoomIn aria-hidden className="h-4 w-4" />}
          isIconOnly
          isPressed={spot !== null}
          label={t("judge.close")}
          tooltip={t("judge.close")}
          onPressedChange={(isPressed) => setSpot(isPressed ? Middle : null)}
        />
      </div>
    </div>
  );
}
