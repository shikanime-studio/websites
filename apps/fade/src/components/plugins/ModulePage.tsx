import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModulesAsked } from "./ModuleFrame";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useModules } from "../../hooks/plugins/useModules";
import { useWords } from "../../i18n/messages";
import { triedOf } from "../../lib/plugins/modules";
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
  const { module, name } = shown;
  const tried = triedOf(module);
  return (
    <article aria-label={name} className="flex flex-col gap-6">
      <StudioPageHeader
        actions={<ModuleSwitch isMain shown={shown} />}
        title={name}
      />
      <div
        className={
          tried
            ? "grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]"
            : "max-w-xl"
        }
      >
        {tried && <TriedPicture name={name} tried={tried} />}
        <div className="flex flex-col gap-4">
          <ModuleAbout asked={asked} shown={shown} />
          {tried && (
            <TrySliders
              tool={module._tag === "tool" ? module : undefined}
              tried={tried}
            />
          )}
          <ModuleUpkeep module={module} />
        </div>
      </div>
    </article>
  );
}
