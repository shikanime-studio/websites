import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** Says that no effect could be made of a file. */
export function PictureFailed() {
  const t = useWords();
  return (
    <div role="alert">
      <Text type="supporting">{t("pictureEffect.failed")}</Text>
    </div>
  );
}
