import type { KeptPictureType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import {
  StudioIconButton,
  StudioPicture,
  useFilePicker,
} from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longest } from "@shikanime-studio/reiya-sdk/own-merch";
import { ImagePlus, X } from "lucide-react";
import { useAddPictures } from "../../hooks/useAddPictures";
import { useWords } from "../../i18n/messages";

interface PicturesFieldProps {
  pictures: readonly KeptPictureType[];
  onAdd: (picture: KeptPictureType) => void;
  onRemove: (id: string) => void;
}

/** The pictures of a piece, of which the first is on its card. */
export function PicturesField({
  pictures,
  onAdd,
  onRemove,
}: PicturesFieldProps) {
  const t = useWords();
  const { add, isAdding } = useAddPictures(onAdd);
  const room = longest.pictures - pictures.length;
  const { field, pick } = useFilePicker({
    label: t("own.addPictures"),
    accept: "image/*",
    onPick: (files) => add(files.slice(0, room)),
  });
  return (
    <div
      aria-label={t("own.pictures")}
      className="flex flex-col gap-2"
      role="group"
    >
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {pictures.map((picture, index) => (
          <PictureTile
            key={picture.id}
            number={index + 1}
            onRemove={() => onRemove(picture.id)}
            picture={picture}
          />
        ))}
      </ul>
      <Button
        icon={<ImagePlus aria-hidden className="h-4 w-4" />}
        isDisabled={room === 0}
        isLoading={isAdding}
        label={t("own.addPictures")}
        onClick={pick}
        variant="secondary"
        {...useOnlineOnly()}
      />
      {field}
    </div>
  );
}

function PictureTile({
  number,
  onRemove,
  picture: { height, src, width },
}: {
  number: number;
  onRemove: () => void;
  picture: KeptPictureType;
}) {
  const t = useWords();
  return (
    <li className="relative aspect-square">
      <StudioPicture
        alt={t("own.picture", { number })}
        className="h-full w-full object-cover"
        height={height}
        src={src}
        width={width}
      />
      <div className="bg-body absolute top-1 right-1">
        <StudioIconButton
          icon={<X className="size-4" />}
          label={t("own.removePicture", { number })}
          onClick={onRemove}
          size="sm"
          variant="ghost"
        />
      </div>
    </li>
  );
}
