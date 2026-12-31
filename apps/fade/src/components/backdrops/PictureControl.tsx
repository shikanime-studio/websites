import type { RenderPlugin } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  StudioIconButton,
  StudioPicture,
  StudioPictureLoading,
} from "@shikanime-studio/design";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ImagePlus, X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  choosePictureAtom,
  pictureUrlAtom,
} from "../../lib/backdrops/picture-atoms";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { pickFile } from "../../lib/photos/fs";

/** Chooses the picture that a module draws with, and shows which it is. */
export function PictureControl({
  plugin,
  layer,
  picture,
  whyNot,
}: {
  readonly plugin: RenderPlugin;
  /** The overlay that names it. */
  readonly layer: string;
  readonly picture: string | undefined;
  /** Why none can be chosen here, if that is so. */
  readonly whyNot?: string | undefined;
}) {
  const chosen = useAtomValue(choosePictureAtom);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {picture !== undefined && <PictureThumb key={picture} id={picture} />}
        <PickKey
          isFirst={picture === undefined}
          layer={layer}
          plugin={plugin}
          whyNot={whyNot}
        />
        {picture !== undefined && <RemoveKey layer={layer} />}
      </div>
      {picture !== undefined && (
        <MissingPicture key={picture} id={picture} missing="backdrop.missing" />
      )}
      {AsyncResult.isFailure(chosen) && !chosen.waiting && <FailedText />}
    </div>
  );
}

function PickKey({
  isFirst,
  layer,
  plugin,
  whyNot,
}: {
  /** There is no picture yet. */
  readonly isFirst: boolean;
  readonly layer: string;
  readonly plugin: RenderPlugin;
  readonly whyNot: string | undefined;
}) {
  const t = useWords();
  const [chosen, choose] = useAtom(choosePictureAtom);
  const pick = () =>
    void Effect.runPromise(pickFile).then((file) => {
      if (file) choose({ plugin, layer, file });
    });
  return (
    <Button
      icon={<ImagePlus className="h-4 w-4" />}
      isDisabled={whyNot !== undefined}
      isLoading={chosen.waiting}
      label={t(isFirst ? "backdrop.choose" : "backdrop.other")}
      onClick={pick}
      {...(whyNot !== undefined && { tooltip: whyNot })}
      size="sm"
      variant="secondary"
    />
  );
}

function RemoveKey({ layer }: { readonly layer: string }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  return (
    <StudioIconButton
      icon={<X className="h-4 w-4" />}
      label={t("backdrop.remove")}
      onClick={() =>
        dispatch({ _tag: "patchLayer", id: layer, patch: { picture: null } })
      }
      size="sm"
      variant="ghost"
    />
  );
}

function FailedText() {
  const t = useWords();
  return (
    <div role="alert">
      <Text type="supporting">{t("backdrop.failed")}</Text>
    </div>
  );
}

function PictureThumb({ id }: { readonly id: string }) {
  const t = useWords();
  const url = useAtomValue(pictureUrlAtom(id));
  if (AsyncResult.isFailure(url) && !url.waiting) return null;
  return (
    <div className="h-10 w-14 shrink-0">
      {AsyncResult.isSuccess(url) ? (
        <StudioPicture
          alt={t("backdrop.chosen")}
          className="h-full w-full rounded object-cover"
          src={url.value}
        />
      ) : (
        <StudioPictureLoading />
      )}
    </div>
  );
}

/** Edits come from other devices too, and pictures stay where they are. */
export function MissingPicture({
  id,
  missing,
}: {
  readonly id: string;
  readonly missing: "backdrop.missing" | "fill.missing";
}) {
  const t = useWords();
  const result = useAtomValue(pictureUrlAtom(id));
  if (!AsyncResult.isFailure(result) || result.waiting) return null;
  return (
    <div role="status">
      <Text type="supporting">{t(missing)}</Text>
    </div>
  );
}
