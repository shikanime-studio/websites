import type { ShownModule } from "../../hooks/plugins/useModules";
import { StudioExplain } from "@shikanime-studio/design";
import { useSearch } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { moduleGuideAddress } from "../../lib/guide/guide-pages";

/** The way to the guide of a module, whoever made it. */
export function ModuleGuideLink({ shown }: { shown: ShownModule }) {
  const t = useWords();
  const { workspace } = useSearch({ strict: false });
  return (
    <StudioExplain
      href={moduleGuideAddress(shown.module.id, workspace)}
      label={t("explain", { name: shown.name })}
    />
  );
}
