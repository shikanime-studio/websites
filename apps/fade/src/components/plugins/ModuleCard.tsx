import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { ShownModule } from "../../hooks/plugins/useModules";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModulesAsked } from "./ModuleFrame";
import { Link, useNavigate } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { keyOf, triedOf } from "../../lib/plugins/modules";
import { ModuleGuideLink } from "../guide/ModuleGuideLink";
import { ModuleWhere } from "../kept/ModuleWhere";
import { AddStep } from "./AddStep";
import { CardPicture } from "./CardPicture";
import { EffectState } from "./EffectState";
import { ModuleSwitch } from "./ModuleSwitch";

interface ModuleCardProps {
  shown: ShownModule;
  /** What the list is narrowed to, for the way back. */
  asked: ModulesAsked;
}

/** The switch says whether it is on, and where it is that someone added it. */
const SaidBeside: ReadonlySet<ModuleTag> = new Set(["new", "off", "added"]);

const pageOf = ({ shown, asked }: ModuleCardProps) =>
  ({
    to: "/modules/$module",
    params: { module: shown.module.id },
    search: asked,
  }) as const;

/**
 * A module in the list, with what it does to the open photo. All of it leads to
 * its page, but for its switch and the line that is dragged over the photo.
 */
export function ModuleCard({
  shown,
  asked,
  place,
}: ModuleCardProps & { place: StudioListPlace }) {
  const navigate = useNavigate();
  const { module, name } = shown;
  const tried = triedOf(module);
  const key = keyOf(module);
  return (
    <li
      {...place}
      aria-label={name}
      className="border-border hover:bg-surface relative isolate flex min-w-0 flex-col border transition-colors"
    >
      {tried && (
        <CardPicture
          name={name}
          onOpen={() => void navigate(pageOf({ shown, asked }))}
          tried={tried}
        />
      )}
      <div className="flex flex-col gap-1 px-2 py-1.5">
        <NameLink shown={shown} asked={asked} />
        <div className="flex min-h-10 flex-wrap items-center sm:min-h-8 gap-x-2">
          <Tags tags={shown.tags} />
          <div className="relative ms-auto flex shrink-0 items-center gap-1">
            <ModuleGuideLink shown={shown} />
            <AddStep isShort shown={shown} />
            <ModuleSwitch shown={shown} />
          </div>
        </div>
        {key !== undefined && <ModuleWhere of={key} />}
        {module._tag === "effect" && (
          <div className="relative flex flex-col gap-1 empty:hidden">
            <EffectState effect={module.effect} />
          </div>
        )}
      </div>
    </li>
  );
}

function NameLink({ shown, asked }: ModuleCardProps) {
  const { name, icon: Icon, isOff } = shown;
  return (
    <div className={`flex items-center gap-2 ${isOff ? "opacity-80" : ""}`}>
      <Icon aria-hidden className="h-4 w-4 shrink-0" />
      <Link
        className="focus-visible:after:ring-primary min-w-0 font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
        {...pageOf({ shown, asked })}
      >
        {name}
      </Link>
    </div>
  );
}

function Tags({ tags }: Pick<ShownModule, "tags">) {
  const t = useWords();
  return (
    <p className="studio-setting__hint m-0 min-w-0 flex-auto">
      {tags
        .filter((tag) => !SaidBeside.has(tag))
        .map((tag) => t(`tag.${tag}`))
        .join(" · ")}
    </p>
  );
}
