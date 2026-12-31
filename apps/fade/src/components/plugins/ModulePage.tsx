import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModulesAsked } from "./ModuleFrame";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useDraft } from "../../hooks/making/useMaking";
import { useModules } from "../../hooks/plugins/useModules";
import { useTabTitle } from "../../hooks/plugins/useTabTitle";
import { useWords } from "../../i18n/messages";
import { subjectOf } from "../../lib/making/drafts";
import { triedOf } from "../../lib/plugins/modules";
import { searchOf } from "../../lib/workspace/workspaces";
import { ChangeEffect } from "../making/ChangeEffect";
import { ModuleAbout } from "./ModuleAbout";
import { ModuleFrame } from "./ModuleFrame";
import { ModuleSwitch } from "./ModuleSwitch";
import { ModuleUpkeep } from "./ModuleUpkeep";
import { TriedPicture } from "./TriedPicture";
import { TrySliders } from "./TrySliders";

interface ModulePageProps {
  id: string;
  asked: ModulesAsked;
}

/** One module: what it does, on the open photo, and what to do with it. */
export function ModulePage({ id, asked }: ModulePageProps) {
  const t = useWords();
  const shown = useModules().find(({ module }) => module.id === id);
  return (
    <ModuleFrame asked={asked} module={shown?.name ?? ""}>
      {shown ? (
        <Shown key={id} asked={asked} shown={shown} />
      ) : (
        <p role="status">{t("plugins.gone")}</p>
      )}
    </ModuleFrame>
  );
}

function Shown({ shown, asked }: { shown: ShownModule; asked: ModulesAsked }) {
  const { module, name, stopped } = shown;
  useTabTitle(name);
  const draft = useDraft(module.id);
  const tried = draft?.tried ?? triedOf(module);
  // Nobody makes more of one that the studio stopped.
  const subject = stopped === undefined ? subjectOf(module) : undefined;
  return (
    <article aria-label={name} className="flex flex-col gap-6">
      <StudioPageHeader
        actions={<ModuleSwitch isMain shown={shown} />}
        title={name}
      />
      <div
        className={
          tried
            ? "grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]"
            : "max-w-xl"
        }
      >
        {tried && (
          <div className="min-w-0 md:sticky md:top-20">
            <TriedPicture name={name} tried={tried} />
          </div>
        )}
        <div className="flex flex-col gap-4">
          <ModuleAbout asked={asked} shown={shown} />
          {tried && (
            <TrySliders
              tool={module._tag === "tool" ? module : undefined}
              tried={tried}
            />
          )}
          {subject && (
            <ChangeEffect
              module={module.id}
              search={searchOf(asked.workspace)}
              subject={subject}
            />
          )}
          <ModuleUpkeep module={module} />
        </div>
      </div>
    </article>
  );
}
