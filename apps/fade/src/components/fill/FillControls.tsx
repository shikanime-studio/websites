import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Eraser } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { fillStepAtom } from "../../lib/fill/fill-atoms";
import { LayerIcons } from "../../lib/icons";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { Needing } from "../attention/Needing";
import { MissingPicture } from "../backdrops/PictureControl";
import { BrushControls } from "../masks/BrushControls";
import { FillForm } from "./FillForm";

const Icon = LayerIcons.aifill;

/** Fills what was painted on the chosen step with what a model makes. */
export function FillControls({ picture }: { picture: string | undefined }) {
  const step = useAtomValue(fillStepAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  if (!step) {
    return (
      <WithAccount>
        <StartButton />
      </WithAccount>
    );
  }
  return (
    <div
      className="flex flex-col gap-2 max-md:portrait:gap-4"
      // The brush of this one goes in place of what heals.
      onPointerDownCapture={() => holdFrameTool(null)}
    >
      <WithAccount>
        <div className="flex flex-col gap-2 max-md:portrait:gap-4">
          <BrushControls />
          <Needing of="connection">
            <FillForm key={step.id} layer={step.id} hurdle={step.hurdle} />
          </Needing>
        </div>
      </WithAccount>
      {step.isFilled && picture !== undefined && (
        <>
          <MissingPicture key={picture} id={picture} missing="fill.missing" />
          <RemoveButton id={step.id} />
        </>
      )}
    </div>
  );
}

/** The chosen step has no place for it, so another one gets it. */
function StartButton() {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const start = () => {
    dispatch({ _tag: "addLayer", kind: "aifill" });
    holdFrameTool(null);
  };
  return (
    <Button
      icon={<Icon aria-hidden className="h-4 w-4" />}
      label={t("fill.start")}
      onClick={start}
      size="sm"
      variant="secondary"
    />
  );
}

/** Greys what needs a model, until one is signed in where it is. */
function WithAccount({ children }: { children: ReactNode }) {
  const t = useWords();
  return (
    <Needing of="painter" say={{ painter: { what: t("fill.noModel") } }}>
      {children}
    </Needing>
  );
}

function RemoveButton({ id }: { id: string }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <div>
      <Button
        icon={<Eraser aria-hidden className="h-4 w-4" />}
        label={t("fill.remove")}
        onClick={() =>
          dispatch({ _tag: "fillLayer", layer: id, filling: null })
        }
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
