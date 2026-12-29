import { FileInput } from "@astryxdesign/core/FileInput";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useUploadPhotos } from "../../hooks/useUploadPhotos";
import { useWords } from "../../i18n/messages";

export function UploadPhotos({ sortieId }: { sortieId: string }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isUploading, upload } = useUploadPhotos(sortieId);
  return (
    <FileInput
      accept="image/jpeg,image/png,image/webp,image/avif"
      changeAction={upload}
      description={onlineOnly.tooltip ?? t("detail.uploadHint")}
      isDisabled={isUploading || onlineOnly.isDisabled === true}
      isLoading={isUploading}
      isMultiple
      label={t("detail.uploadCta")}
      mode="dropzone"
      onChange={() => {}}
      value={null}
    />
  );
}
