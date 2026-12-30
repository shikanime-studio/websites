import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { aboutIn } from "../../lib/plugins/marketplace";
import { cardAtom, CardEdge, untriedAtom } from "../../lib/plugins/tried-atoms";
import { AddPlugin } from "./AddPlugin";
import { PluginPicture } from "./PluginPicture";

interface PluginCardProps {
  listed: ListedPlugin;
  /** Where one was in the editor, to lead back there. */
  workspace: string | undefined;
}

/** A plugin of the marketplace, with what it does to the open photo. */
export function PluginCard({ listed, workspace }: PluginCardProps) {
  const t = useWords();
  const heading = useId();
  const navigate = useNavigate();
  const { id, name, author } = listed;
  return (
    <li
      aria-labelledby={heading}
      className="border-border flex min-w-0 flex-col border"
    >
      <CardPicture listed={listed} />
      <div className="flex grow flex-col gap-1 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={heading} className="m-0 text-base font-medium">
            {name}
          </h2>
          <span className="studio-label">
            {t(
              listed._tag === "preset"
                ? "plugins.isPreset"
                : "plugins.isEffect",
            )}
          </span>
        </div>
        <p className="m-0 text-sm">{aboutIn(listed, useLanguage())}</p>
        <p className="studio-setting__hint grow">
          {t("plugins.by", { author })}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <AddPlugin listed={listed} />
          <Button
            label={t("plugins.try", { name })}
            size="sm"
            variant="ghost"
            onClick={() =>
              void navigate({
                to: "/plugins",
                search: { workspace, show: "marketplace", plugin: id },
              })
            }
          >
            {t("plugins.tryShort")}
          </Button>
        </div>
      </div>
    </li>
  );
}

function CardPicture({ listed }: { listed: ListedPlugin }) {
  const t = useWords();
  const before = useAtomValue(untriedAtom(CardEdge));
  const after = useAtomValue(cardAtom(listed));
  const isGone = isFailure(before) || isFailure(after);
  return (
    <div
      aria-busy={!isGone && after._tag === "Initial"}
      className="bg-muted relative flex aspect-[4/3] items-center justify-center overflow-hidden"
    >
      {isGone ? (
        <span className="studio-setting__hint">{t("plugins.noPicture")}</span>
      ) : (
        <PluginPicture
          before={getOrElse(before, () => null)}
          after={getOrElse(after, () => null)}
          name={listed.name}
          split={0.5}
        />
      )}
    </div>
  );
}
