import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModuleWords } from "../../lib/plugins/modules";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useScrollRow } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { ModuleTags } from "../../lib/plugins/module-tags";

interface ModuleTagFilterProps {
  asked: readonly ModuleTag[];
  /** Those that are shown now. A tag that none of them has leads nowhere. */
  modules: readonly ModuleWords[];
  onAsk: (tags: readonly ModuleTag[]) => void;
}

/** Narrows the list to modules that have every tag that is pressed. */
export function ModuleTagFilter({
  asked,
  modules,
  onAsk,
}: ModuleTagFilterProps) {
  const t = useWords();
  const { row } = useScrollRow();
  const found = new Set(modules.flatMap(({ tags }) => tags));
  return (
    <div
      role="group"
      aria-label={t("plugins.tags")}
      className="scrollbar-hide flex gap-1 overflow-x-auto sm:flex-wrap"
      {...row}
    >
      {ModuleTags.map((tag) => {
        const isPressed = asked.includes(tag);
        return (
          <ToggleButton
            key={tag}
            className="shrink-0"
            isDisabled={!isPressed && !found.has(tag)}
            isPressed={isPressed}
            label={t(`tag.${tag}`)}
            onPressedChange={() =>
              onAsk(
                isPressed
                  ? asked.filter((one) => one !== tag)
                  : [...asked, tag],
              )
            }
            size="sm"
          />
        );
      })}
    </div>
  );
}
