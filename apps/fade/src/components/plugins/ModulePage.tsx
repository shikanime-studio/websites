import type { ReactNode } from "react";
import type { ShownModule } from "../../hooks/plugins/useModules";
import type { Tried } from "../../lib/plugins/tried";
import type { ModulesAsked } from "./ModuleFrame";
import { Badge } from "@astryxdesign/core/Badge";
import { useAtomValue } from "@effect/atom-react";
import {
  StudioBlockLoading,
  StudioPageHeader,
  StudioTogether,
} from "@shikanime-studio/design";
import { make } from "effect/reactivity/Atom";
import { useDraft } from "../../hooks/making/useMaking";
import { useModuleAt } from "../../hooks/plugins/useModules";
import { useTabTitle } from "../../hooks/plugins/useTabTitle";
import { useWords } from "../../i18n/messages";
import { triedOf } from "../../lib/plugins/modules";
import { isMakingAtom } from "../../lib/plugins/tried-atoms";
import { findKeymap } from "../../lib/shortcuts/keymaps";
import { EffectPicture } from "../effects/EffectPicture";
import { ModuleGuide } from "../guide/ModuleGuide";
import { ModuleGuideLink } from "../guide/ModuleGuideLink";
import { KeymapKeys } from "../shortcuts/KeymapKeys";
import { AddStep } from "./AddStep";
import { ModuleAbout } from "./ModuleAbout";
import { ModuleFrame } from "./ModuleFrame";
import { ModuleSwitch } from "./ModuleSwitch";
import { TriedPicture } from "./TriedPicture";
import { WhatToDo } from "./WhatToDo";

interface ModulePageProps {
  id: string;
  asked: ModulesAsked;
}

/** One module: what it does, on the open photo, and what to do with it. */
export function ModulePage({ id, asked }: ModulePageProps) {
  const t = useWords();
  const { shown, state, isUnreviewed } = useModuleAt(id);
  return (
    <ModuleFrame asked={asked} module={shown?.name ?? ""}>
      <StudioTogether
        isRead={shown !== undefined || state !== "opening"}
        waiting={<StudioBlockLoading height={320} />}
      >
        {shown ? (
          <Shown key={id} {...{ asked, shown, isUnreviewed }} />
        ) : (
          state !== "opening" && (
            <p role="status">
              {t(state === "unread" ? "market.notOpened" : "plugins.gone")}
            </p>
          )
        )}
      </StudioTogether>
    </ModuleFrame>
  );
}

interface ShownProps {
  shown: ShownModule;
  asked: ModulesAsked;
  /** It is here by its link, and nobody at the studio looked at it. */
  isUnreviewed: boolean;
}

function Shown({ shown, asked, isUnreviewed }: ShownProps) {
  const t = useWords();
  const { module, name } = shown;
  useTabTitle(name);
  const draft = useDraft(module.id);
  const own = triedOf(module);
  const tried = draft?.tried ?? own;
  const keymap = findKeymap(module.id);
  return (
    <article aria-label={name} className="flex flex-col gap-6">
      <Heading shown={shown} isUnreviewed={isUnreviewed} />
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
          {isUnreviewed && <p className="m-0">{t("market.unreviewedWhy")}</p>}
          <ModuleAbout asked={asked} shown={shown} />
          {keymap && <KeymapKeys keymap={keymap} />}
          {module._tag === "effect" && <EffectPicture effect={module.effect} />}
          <OnceMade tried={own}>
            <WhatToDo asked={asked} shown={shown} tried={tried} />
          </OnceMade>
        </div>
      </div>
      <ModuleGuide shown={shown} />
    </article>
  );
}

/** For a module that has nothing to try. */
const neverAtom = make(false);

/** All that its sliders would push down, if they came after it. */
function OnceMade({
  tried,
  children,
}: {
  tried: Tried | undefined;
  children: ReactNode;
}) {
  const isMaking = useAtomValue(tried ? isMakingAtom(tried) : neverAtom);
  return (
    <StudioTogether
      isRead={!isMaking}
      waiting={<StudioBlockLoading height={132} />}
    >
      {!isMaking && children}
    </StudioTogether>
  );
}

function Heading({ shown, isUnreviewed }: Omit<ShownProps, "asked">) {
  const t = useWords();
  return (
    <StudioPageHeader
      actions={
        <div className="flex flex-wrap items-center gap-3">
          {isUnreviewed && (
            <Badge label={t("market.unreviewed")} variant="warning" />
          )}
          <ModuleGuideLink shown={shown} />
          <AddStep shown={shown} />
          <ModuleSwitch shown={shown} />
        </div>
      }
      title={shown.name}
    />
  );
}
