import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModulesAsked } from "./ModuleFrame";
import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { EffectState } from "./EffectState";
import { ModuleSwitch } from "./ModuleSwitch";

interface ModuleRowProps {
  shown: ShownModule;
  /** What the list is narrowed to, for the way back. */
  asked: ModulesAsked;
}

/** Beside it is a switch, or a button to add it. */
const SaidBySwitch: ReadonlySet<ModuleTag> = new Set(["new", "off"]);

/** A module in the list. All of it leads to its page, but for its switch. */
export function ModuleRow({ shown, asked }: ModuleRowProps) {
  const t = useWords();
  const { module, name, icon: Icon, tags, isOff } = shown;
  return (
    <li
      aria-label={name}
      className="border-border hover:bg-surface relative flex min-w-0 flex-col border-b py-2 transition-colors"
    >
      <div className="flex items-center gap-3">
        <Icon
          aria-hidden
          className={`h-4 w-4 shrink-0 ${isOff ? "opacity-50" : ""}`}
        />
        <div className={`min-w-0 flex-1 ${isOff ? "opacity-60" : ""}`}>
          <Link
            className="focus-visible:after:ring-primary block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
            params={{ module: module.id }}
            search={asked}
            to="/modules/$module"
          >
            {name}
          </Link>
          <p className="studio-setting__hint m-0 truncate">
            {tags
              .filter((tag) => !SaidBySwitch.has(tag))
              .map((tag) => t(`tag.${tag}`))
              .join(" · ")}
          </p>
        </div>
        <div className="relative shrink-0">
          <ModuleSwitch shown={shown} />
        </div>
      </div>
      {module._tag === "effect" && (
        <div className="relative flex flex-col gap-1 empty:hidden">
          <EffectState effect={module.effect} />
        </div>
      )}
    </li>
  );
}
