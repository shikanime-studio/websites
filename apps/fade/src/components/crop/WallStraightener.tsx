import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { autocropAtom, Finding as Found } from "../../lib/crop/autocrop-atoms";
import { wallsAtom } from "../../lib/crop/framing-atoms";
import { Finding } from "./Finding";

/** Moves the slider for walls that lean in to where they are upright. */
export function WallStraightener() {
  const t = useWords();
  const find = useAtomSet(autocropAtom);
  return (
    <div className="flex flex-col gap-2">
      <div>
        <StudioActionButton
          state={useAtomValue(wallsAtom)}
          label={t("lens.walls")}
          tooltip={t("lens.walls.how")}
          size="sm"
          variant="secondary"
          onClick={() => find(Found.Walls())}
        />
      </div>
      <Finding isOfWalls />
    </div>
  );
}
