import { Text } from "@astryxdesign/core/Text";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";

/** Says that a page is in English, to who reads Fade in another language. */
export function GuideLanguage({
  language,
}: {
  /** The one that the page is in. */
  language: string;
}) {
  const words = useStudioWords();
  if (useLanguage() === language) return null;
  return (
    <p className="m-0 mb-3">
      <Text type="supporting">{words.guideInEnglish}</Text>
    </p>
  );
}
