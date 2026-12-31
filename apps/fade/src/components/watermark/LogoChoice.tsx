import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioPicture, StudioPictureLoading } from "@shikanime-studio/design";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ImagePlus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { pictureUrlAtom } from "../../lib/backdrops/picture-atoms";
import { pickPicture } from "../../lib/photos/fs";
import {
  chooseLogoAtom,
  watermarkChoiceAtom,
} from "../../lib/watermark/watermark-atoms";

/** Chooses the logo, and shows which it is. */
export function LogoChoice() {
  const t = useWords();
  const { picture } = useAtomValue(watermarkChoiceAtom);
  const [chosen, choose] = useAtom(chooseLogoAtom);
  const pick = () =>
    void Effect.runPromise(pickPicture).then((file) => {
      if (file) choose(file);
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {picture !== undefined && <Logo key={picture} id={picture} />}
        <Button
          icon={<ImagePlus className="h-4 w-4" />}
          isLoading={chosen.waiting}
          label={t(
            picture === undefined ? "watermark.choose" : "watermark.other",
          )}
          onClick={pick}
          size="sm"
          variant="secondary"
        />
      </div>
      {AsyncResult.isFailure(chosen) && !chosen.waiting && (
        <div role="alert">
          <Text type="supporting">{t("watermark.LogoUnreadable")}</Text>
        </div>
      )}
    </div>
  );
}

function Logo({ id }: { readonly id: string }) {
  const t = useWords();
  const url = useAtomValue(pictureUrlAtom(id));
  if (AsyncResult.isFailure(url) && !url.waiting) {
    return (
      <div role="status">
        <Text type="supporting">{t("watermark.missing")}</Text>
      </div>
    );
  }
  return (
    // As light as dark logos need, and as dark as light ones do.
    <div className="h-10 w-14 shrink-0 bg-neutral-500 p-1">
      {AsyncResult.isSuccess(url) ? (
        <StudioPicture
          alt={t("watermark.chosen")}
          className="h-full w-full object-contain"
          src={url.value}
        />
      ) : (
        <StudioPictureLoading />
      )}
    </div>
  );
}
