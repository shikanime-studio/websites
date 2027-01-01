import type { ShownModule } from "../../hooks/plugins/useModules";
import type { Module } from "../../lib/plugins/modules";
import { useAtomValue } from "@effect/atom-react";
import { StudioBlockLoading, StudioTogether } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { GuideFrame } from "@shikanime-studio/foundation/guide/frame";
import { Link, Navigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { useModuleToExplain } from "../../hooks/plugins/useModules";
import { useTabTitle } from "../../hooks/plugins/useTabTitle";
import { useWords } from "../../i18n/messages";
import { writtenPageOf } from "../../lib/guide/guide-pages";
import { toldOf } from "../../lib/guide/module-guide";
import { triedOf } from "../../lib/plugins/modules";
import { isMakingAtom, triedEffectAtom } from "../../lib/plugins/tried-atoms";
import { HowToUse } from "./HowToUse";
import { ModuleSettingsList } from "./ModuleSettingsList";

/** The guide of a module by its id, made of what the module says of itself. */
export function ModuleGuide({ id }: { id: string }) {
  const t = useWords();
  const { shown, state } = useModuleToExplain(id);
  // What Fade comes with has a page that was written for it.
  const written = shown && writtenPageOf(shown.module);
  if (written) {
    const { path, part = "" } = written;
    return (
      <Navigate hash={part} params={{ _splat: path }} replace to="/guide/$" />
    );
  }
  return (
    <GuideFrame parts={undefined} path={`modules/${id}`}>
      <StudioTogether
        isRead={shown !== undefined || state !== "opening"}
        waiting={<StudioBlockLoading height={320} />}
      >
        {shown ? (
          <Told shown={shown} />
        ) : (
          state !== "opening" && (
            <p role="status">
              {t(state === "unread" ? "market.notOpened" : "plugins.gone")}
            </p>
          )
        )}
      </StudioTogether>
    </GuideFrame>
  );
}

/** For a module that nothing is drawn with. */
const noEffectAtom = make(null);
const neverAtom = make(false);

/** The effect that a module is, once its code was read. */
function useEffectOf(module: Module) {
  const tried = triedOf(module);
  const made = useAtomValue(tried ? triedEffectAtom(tried) : noEffectAtom);
  const isMaking = useAtomValue(tried ? isMakingAtom(tried) : neverAtom);
  return { effect: made && getOrElse(made, () => null), isMaking };
}

function Told({ shown }: { shown: ShownModule }) {
  const t = useWords();
  const language = useLanguage();
  const { module, name, about, from } = shown;
  useTabTitle(name);
  const { effect, isMaking } = useEffectOf(module);
  return (
    <StudioTogether
      isRead={!isMaking}
      waiting={<StudioBlockLoading height={320} />}
    >
      {!isMaking && (
        <article className="prose">
          <h1>{name}</h1>
          {from && <p className="studio-setting__hint">{from}</p>}
          {toldOf({ module, about, effect, language }).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <HowToUse effect={effect} module={module} name={name} />
          <ModuleSettingsList effect={effect} module={module} />
          <p>
            <Link params={{ module: module.id }} search to="/modules/$module">
              {t("moduleGuide.open")}
            </Link>
          </p>
        </article>
      )}
    </StudioTogether>
  );
}
