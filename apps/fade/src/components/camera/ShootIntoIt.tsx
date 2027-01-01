import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { StudioOff } from "@shikanime-studio/design";
import { Effect } from "effect";
import { Camera } from "lucide-react";
import { useCameraOff } from "../../hooks/camera/useCameraOff";
import { useWords } from "../../i18n/messages";

interface ShootIntoItProps {
  readonly isDisabled: boolean;
  readonly onPick: (picked: Picked) => void;
}

/** Makes a project that has nothing in it yet: a camera fills it. */
export function ShootIntoIt({ isDisabled, onPick }: ShootIntoItProps) {
  const t = useWords();
  const pick = () =>
    onPick({
      ...{ id: crypto.randomUUID(), name: t("camera"), count: 0 },
      ...{ additions: Effect.succeed([]), from: "camera" },
    });
  return (
    <StudioOff reason={useCameraOff()}>
      {(off) => (
        <Button
          {...off}
          icon={<Camera aria-hidden className="h-4 w-4" />}
          isDisabled={isDisabled || off.isDisabled === true}
          label={t("camera.connect")}
          onClick={pick}
          size="sm"
          variant="secondary"
        />
      )}
    </StudioOff>
  );
}
