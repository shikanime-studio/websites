import { StudioPath } from "@shikanime-studio/design";
import { useWords } from "../i18n/messages";

/** Every page below the list of sorties leads back to it. */
export function SortiePath({ current }: { current?: string }) {
  const t = useWords();
  return (
    <StudioPath
      current={current}
      levels={[{ href: "/", label: t("nav.sorties") }]}
    />
  );
}
