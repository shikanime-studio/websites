import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Eraser } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { accountAtom } from "../../lib/ask/accounts";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { fillStepAtom } from "../../lib/fill/fill-atoms";
import { LayerIcons } from "../../lib/icons";
import { NotSetUp } from "../ask/NotSetUp";
import { Needing } from "../attention/Needing";
import { MissingPicture } from "../backdrops/PictureControl";
import { BrushControls } from "../masks/BrushControls";
import { FillForm } from "./FillForm";

const Icon = LayerIcons.aifill;

/** Fills what was painted on the chosen step with what a model makes. */
export function FillControls({ picture }: { picture: string | undefined }) {
  const step = useAtomValue(fillStepAtom);
  // Wide windows have the brush beside this, with the step.
  const isPhone = useIsPhone();
  if (!step) {
    return (
      <WithAccount>
        <StartButton />
      </WithAccount>
    );
  }
  return (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4">
      <WithAccount>
        <div className="flex flex-col gap-2 max-md:portrait:gap-4">
          {isPhone && <BrushControls />}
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
  return (
    <Button
      icon={<Icon aria-hidden className="h-4 w-4" />}
      label={t("fill.start")}
      onClick={() => dispatch({ _tag: "addLayer", kind: "aifill" })}
      size="sm"
      variant="secondary"
    />
  );
}

/** Greys what needs a model, until one is signed in where it is. */
function WithAccount({ children }: { children: ReactNode }) {
  const t = useWords();
  const search = useWorkspaceSearch();
  if (useAtomValue(accountAtom("openrouter"))) return children;
  return (
    <NotSetUp help={t("fill.signIn")} search={search} what={t("fill.noModel")}>
      {children}
    </NotSetUp>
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
