import { Text } from "@astryxdesign/core/Text";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";

/** Says that the guide is in English, to who reads Fade in another language. */
export function GuideLanguage() {
  const words = useStudioWords();
  if (useLanguage() === "en") return null;
  return (
    <p className="m-0 mb-3">
      <Text type="supporting">{words.guideInEnglish}</Text>
    </p>
  );
}
