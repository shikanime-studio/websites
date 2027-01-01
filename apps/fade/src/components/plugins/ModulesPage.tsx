import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModulesAsked } from "./ModuleFrame";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomMount } from "@effect/atom-react";
import { StudioPageHeader } from "@shikanime-studio/design";
import { StudioLongList } from "@shikanime-studio/design/list";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { useFoundModules } from "../../hooks/plugins/useFoundModules";
import { useModules } from "../../hooks/plugins/useModules";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { lookForModulesAtom } from "../../lib/kept/kept-atoms";
import { FromPicture } from "../effects/FromPicture";
import { OpenModule } from "../live/OpenModule";
import { ReviewLink } from "../market/ReviewLink";
import { ModuleCard } from "./ModuleCard";
import { ModuleFrame } from "./ModuleFrame";
import { ModuleTagFilter } from "./ModuleTagFilter";
import { TriedOn } from "./TriedOn";

interface ModulesPageProps {
  asked: ModulesAsked;
}

/** What the list is narrowed to, kept in the address. */
function useNarrowing({ asked }: ModulesPageProps) {
  const navigate = useNavigate();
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
  return { find, tags, ask };
}

/** All that Fade is made of, and all that there is to add to it. */
export function ModulesPage({ asked }: ModulesPageProps) {
  const t = useWords();
  const { find, tags, ask } = useNarrowing({ asked });
  const found = useFoundModules(useModules(), { find, tags });
  useAtomMount(lookForModulesAtom);
  return (
    <ModuleFrame asked={asked}>
      <StudioPageHeader
        actions={
          <>
            <OpenModule />
            <FromPicture />
          </>
        }
        lede={t("plugins.why")}
        title={t("plugins")}
      />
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
        <ModuleCards asked={asked} found={found} />
        <ToMarket asked={asked} />
      </div>
    </ModuleFrame>
  );
}

function ModuleCards({
  asked,
  found,
}: ModulesPageProps & { found: readonly ShownModule[] }) {
  const t = useWords();
  return (
    <StudioLongList
      aria-label={t("plugins")}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] items-start gap-3 p-0 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]"
      drawing={PAGE_POLICY.modules}
      items={found}
      keyOf={({ module }) => module.id}
    >
      {(shown, place) => (
        <ModuleCard asked={asked} place={place} shown={shown} />
      )}
    </StudioLongList>
  );
}

/** The way to send a module of one's own to everyone. */
function ToMarket({ asked: { workspace } }: ModulesPageProps) {
  const t = useWords();
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <p className="studio-setting__hint m-0">{t("plugins.marketWhy")}</p>
      <Link
        className="flex min-h-11 items-center text-sm underline sm:min-h-0"
        search={{ workspace }}
        to="/modules/send"
      >
        {t("plugins.send")}
      </Link>
      <ReviewLink workspace={workspace} />
    </div>
  );
}
