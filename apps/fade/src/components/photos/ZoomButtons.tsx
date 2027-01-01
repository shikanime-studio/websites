import type { useZoomSteps } from "../../hooks/photos/useZoomSteps";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Minus, Plus } from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { closeUpAtom, shownScaleAtom } from "../../lib/photos/zoom-atoms";
import { BarLine } from "./BarLine";

const percentOf = (scale: number | null) =>
  scale === null ? "–" : `${Math.round(scale * 100)}%`;

interface ZoomButtonsProps {
  isOff: boolean;
  /** Whether the size is only read out, to make room for what comes after. */
  isNarrow: boolean;
  steps: ReturnType<typeof useZoomSteps>;
}

/** On a phone, two fingers do what the buttons beside the size do. */
export function ZoomButtons({ isOff, isNarrow, steps }: ZoomButtonsProps) {
  const isClose = useAtomValue(closeUpAtom) !== null;
  const isPhone = useIsPhone();
  // A whole photo is as large as the phone, which has little room to say so.
  const isSizeHidden = isNarrow || (isPhone && !isClose);
  return (
    <>
      {!isPhone && (
        <StepButton
          way="out"
          isDisabled={isOff || !isClose}
          onClick={steps.further}
        />
      )}
      <ShownScale isHidden={isSizeHidden} />
      {!isPhone && (
        <StepButton way="in" isDisabled={isOff} onClick={steps.closer} />
      )}
      {!isSizeHidden && <BarLine />}
      <WholeOrFull isDisabled={isOff} onClick={steps.toggle} />
    </>
  );
}

interface KeyProps {
  isDisabled: boolean;
  onClick: () => void;
}

const Ways = {
  out: { Icon: Minus, label: "zoom.out", shortcut: "zoomOut" },
  in: { Icon: Plus, label: "zoom.in", shortcut: "zoomIn" },
} as const;

function StepButton({ way, ...key }: KeyProps & { way: keyof typeof Ways }) {
  const { Icon, label, shortcut } = Ways[way];
  const t = useWords();
  const tip = useKeyTip();
  return (
    <StudioIconButton
      icon={<Icon className="h-4 w-4" />}
      label={t(label)}
      tooltip={tip(shortcut, t(label))}
      size="sm"
      variant="ghost"
      {...key}
    />
  );
}

function ShownScale({ isHidden }: { isHidden: boolean }) {
  const t = useWords();
  return (
    <span
      className={
        isHidden ? "sr-only" : "w-12 text-center font-mono text-xs tabular-nums"
      }
      role="status"
      aria-label={t("zoom.level")}
    >
      {percentOf(useAtomValue(shownScaleAtom))}
    </span>
  );
}

function WholeOrFull(key: KeyProps) {
  const t = useWords();
  const tip = useKeyTip();
  const isClose = useAtomValue(closeUpAtom) !== null;
  return (
    <Button
      label={t(isClose ? "zoom.fit" : "zoom.full")}
      tooltip={tip("toggleZoom", t("shortcut.toggleZoom"))}
      size="sm"
      variant="ghost"
      {...key}
    />
  );
}
