import { Button } from "@astryxdesign/core/Button";
import { useNavigate } from "@tanstack/react-router";
import { ImagePlus } from "lucide-react";
import { usePictureEffect } from "../../hooks/effects/usePictureEffect";
import { useWords } from "../../i18n/messages";
import { PictureFailed } from "./PictureFailed";

/** Makes an effect of a picture, and goes to its page. */
export function FromPicture() {
  const t = useWords();
  const navigate = useNavigate();
  const { pick, isMaking, hasFailed } = usePictureEffect({
    isOnPhoto: false,
    onAdded: ({ key }) =>
      void navigate({
        ...{ to: "/modules/$module", params: { module: key } },
        search: (before) => before,
      }),
  });
  return (
    <div className="flex flex-col gap-2">
      <Button
        icon={<ImagePlus className="h-4 w-4" />}
        isLoading={isMaking}
        label={t("pictureEffect.new")}
        onClick={pick}
        size="sm"
        variant="secondary"
      />
      {hasFailed && <PictureFailed />}
    </div>
  );
}
