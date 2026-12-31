import type { FillHurdle } from "../../lib/fill/fill-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Eraser } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { accountAtom } from "../../lib/ask/accounts";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { fillStepAtom } from "../../lib/fill/fill-atoms";
import { LayerIcons } from "../../lib/icons";
import { SignInButton } from "../ask/SignInButton";
import { MissingPicture } from "../backdrops/PictureControl";
import { BrushControls } from "../masks/BrushControls";
import { FillForm } from "./FillForm";

const Icon = LayerIcons.aifill;

/** Fills what was painted on the chosen step with what a model makes. */
export function FillControls({ picture }: { picture: string | undefined }) {
  const step = useAtomValue(fillStepAtom);
  // Wide windows have the brush beside this, with the step.
  const isPhone = useIsPhone();
  if (!step) return <StartButton />;
  return (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4">
      {isPhone && <BrushControls />}
      <Filling id={step.id} hurdle={step.hurdle} />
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

function Filling({ id, hurdle }: { id: string; hurdle: FillHurdle | null }) {
  const t = useWords();
  const account = useAtomValue(accountAtom("openrouter"));
  if (account) return <FillForm key={id} layer={id} hurdle={hurdle} />;
  return (
    <>
      <Text type="supporting">{t("fill.signIn")}</Text>
      <div>
        <SignInButton provider="openrouter" variant="primary" />
      </div>
    </>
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
