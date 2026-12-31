import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModulesAsked } from "./ModuleFrame";
import { Link } from "@astryxdesign/core/Link";
import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { useFoundModules } from "../../hooks/plugins/useFoundModules";
import { useModules } from "../../hooks/plugins/useModules";
import { useWords } from "../../i18n/messages";
import { DrivePlugins } from "./DrivePlugins";
import { ModuleCard } from "./ModuleCard";
import { ModuleFrame } from "./ModuleFrame";
import { ModuleTagFilter } from "./ModuleTagFilter";
import { TriedOn } from "./TriedOn";

const HowToSend =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects#the-marketplace";

/** All that Fade is made of, and all that there is to add to it. */
export function ModulesPage({ asked }: { asked: ModulesAsked }) {
  const t = useWords();
  const navigate = useNavigate();
  const modules = useModules();
  const { workspace, tags = [] } = asked;
  // The address follows a moment later, and must not take back what was typed.
  const [find, setFind] = useState(asked.find ?? "");
  const ask = (find: string, tags: readonly ModuleTag[]) => {
    setFind(find);
    void navigate({
      to: "/modules",
      search: {
        workspace,
        find: find || undefined,
        tags: tags.length > 0 ? tags : undefined,
      },
      replace: true,
      resetScroll: false,
    });
  };
  const found = useFoundModules(modules, { find, tags });
  return (
    <ModuleFrame asked={asked}>
      <StudioPageHeader title={t("plugins")} lede={t("plugins.why")} />
      <div className="flex flex-col gap-3">
        <TextInput
          hasClear
          isLabelHidden
          label={t("plugins.search")}
          onChange={(value) => ask(value, tags)}
          placeholder={t("plugins.search")}
          startIcon={Search}
          value={find}
          width="100%"
        />
        <ModuleTagFilter
          asked={tags}
          modules={found}
          onAsk={(next) => ask(find, next)}
        />
        {found.length === 0 && (
          <p role="status">{t("plugins.notFound", { query: find })}</p>
        )}
        <TriedOn />
        <ul
          aria-label={t("plugins")}
          className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] items-start gap-3 p-0 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]"
        >
          {found.map((shown) => (
            <ModuleCard key={shown.module.id} asked={asked} shown={shown} />
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-x-2">
          <p className="studio-setting__hint m-0">{t("plugins.marketWhy")}</p>
          <Link
            className="flex min-h-11 items-center sm:min-h-0"
            color="inherit"
            size="sm"
            hasUnderline
            href={HowToSend}
          >
            {t("plugins.send")}
          </Link>
        </div>
        <div className="studio-settings">
          <DrivePlugins />
        </div>
      </div>
    </ModuleFrame>
  );
}
