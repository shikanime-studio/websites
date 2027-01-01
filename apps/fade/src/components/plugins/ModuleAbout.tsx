import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { Module } from "../../lib/plugins/modules";
import type { ModulesAsked } from "./ModuleFrame";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { SyncModule } from "../kept/SyncModule";
import { LiveMay } from "../live/LiveMay";
import { SharedUpkeep } from "../market/SharedUpkeep";
import { EffectState } from "./EffectState";
import { ModuleReach } from "./ModuleReach";

interface ModuleAboutProps {
  shown: ShownModule;
  asked: ModulesAsked;
}

/** Whether the assistant wrote it. */
const isMade = (module: Module): boolean =>
  (module._tag === "effect" && module.effect.madeBy !== undefined) ||
  (module._tag === "live" && module.live.madeBy !== undefined);

/** The switch over it says that it is off, or not here yet. */
const isNotOnSwitch = (tag: ModuleTag) => tag !== "off" && tag !== "new";

/** What a module is for, whose it is, and its tags. */
export function ModuleAbout({ shown, asked }: ModuleAboutProps) {
  const t = useWords();
  const { module, about, from, tags, stopped } = shown;
  const isFromOthers =
    module._tag === "new" ||
    module._tag === "action" ||
    module._tag === "effect";
  return (
    <>
      {module._tag === "effect" && <EffectState effect={module.effect} />}
      {stopped !== undefined && (
        <p className="m-0" role="status">
          {t("market.stoppedFor", { reason: stopped })}
        </p>
      )}
      {about && <p className="m-0 whitespace-pre-line">{about}</p>}
      {module._tag === "action" && <p className="m-0">{t("actions.where")}</p>}
      {isMade(module) && (
        <p className="studio-setting__hint m-0">{t("offer.madeBy")}</p>
      )}
      {from && <p className="studio-setting__hint m-0">{from}</p>}
      <ul
        aria-label={t("plugins.tags")}
        className="m-0 flex list-none flex-wrap gap-1 p-0"
      >
        {tags.filter(isNotOnSwitch).map((tag) => (
          <li key={tag}>
            <Link
              className="border-border hover:bg-surface flex min-h-11 items-center border px-3 text-xs sm:min-h-7 sm:px-2"
              search={{ workspace: asked.workspace, tags: [tag] }}
              to="/modules"
            >
              {t(`tag.${tag}`)}
            </Link>
          </li>
        ))}
      </ul>
      <SyncModule module={module} name={shown.name} />
      {module._tag === "live" && <LiveMay live={module.live} />}
      {isFromOthers && <ModuleReach module={module} />}
      <SharedUpkeep shown={shown} />
    </>
  );
}
