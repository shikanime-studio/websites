import type { ShownModule } from "../../hooks/plugins/useModules";
import { StudioExplain } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { guideOfModule } from "../../lib/guide/guide-pages";

/** The way to the guide of a module, whoever made it. */
export function ModuleGuideLink({ shown }: { shown: ShownModule }) {
  const t = useWords();
  return (
    <StudioExplain
      href={guideOfModule(shown.module)}
      label={t("explain", { name: shown.name })}
    />
  );
}
