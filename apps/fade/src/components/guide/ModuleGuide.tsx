import type { AddedEffect } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { ShownModule } from "../../hooks/plugins/useModules";
import type { Module } from "../../lib/plugins/modules";
import { useAtomValue } from "@effect/atom-react";
import { StudioBlockLoading, StudioTogether } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { WrittenText } from "@shikanime-studio/foundation/guide/text";
import { useLocation } from "@tanstack/react-router";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { useEffect, useRef } from "react";
import { useWords } from "../../i18n/messages";
import { GuidePart, writtenGuideOf } from "../../lib/guide/guide-pages";
import { toldOf } from "../../lib/guide/module-guide";
import { moduleGuideAtom } from "../../lib/guide/module-guide-atoms";
import { triedOf } from "../../lib/plugins/modules";
import { isMakingAtom, triedEffectAtom } from "../../lib/plugins/tried-atoms";
import { HowToUse } from "./HowToUse";
import { ModuleSettingsList } from "./ModuleSettingsList";
import { SameTool } from "./SameTool";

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

/** The guide of a module, as a part of its page: what it is for, and how. */
export function ModuleGuide({ shown }: { shown: ShownModule }) {
  const { effect, isMaking } = useEffectOf(shown.module);
  const written = writtenGuideOf(shown.module);
  return written === undefined ? (
    // What is over it has its height only then, and the guide its place.
    <GuideSection isThere={!isMaking}>
      <Told effect={effect} shown={shown} />
    </GuideSection>
  ) : (
    <Written guide={written} isMaking={isMaking} module={shown.module.id} />
  );
}

interface GuideSectionProps {
  /** Whether its text has come. */
  isThere: boolean;
  children: ReactNode;
}

/** Comes into view for a link that leads to it, once there is a text. */
function GuideSection({ isThere, children }: GuideSectionProps) {
  const t = useWords();
  const { hash } = useLocation();
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isThere && hash === GuidePart) sectionRef.current?.scrollIntoView();
  }, [isThere, hash]);
  return (
    <section
      ref={sectionRef}
      aria-labelledby={`${GuidePart}-title`}
      className="border-border flex max-w-3xl scroll-mt-32 flex-col gap-4 border-t pt-6"
      id={GuidePart}
    >
      <h2 className="m-0 text-xl font-semibold" id={`${GuidePart}-title`}>
        {t("guide")}
      </h2>
      <StudioTogether
        isRead={isThere}
        waiting={<StudioBlockLoading height={160} />}
      >
        {isThere && children}
      </StudioTogether>
    </section>
  );
}

interface WrittenProps {
  guide: string;
  isMaking: boolean;
  module: string;
}

/** The text that is beside the code of a module of Fade. */
function Written({ guide, isMaking, module }: WrittenProps) {
  const t = useWords();
  const language = useLanguage();
  const read = useAtomValue(moduleGuideAtom(language)(guide));
  const text = getOrElse(read, () => null);
  return (
    <GuideSection isThere={!isMaking && (text !== null || isFailure(read))}>
      <SameTool module={module} />
      {text ? (
        <WrittenText html={text.html} language={text.language} />
      ) : (
        <p role="status">{t("moduleGuide.notOpened")}</p>
      )}
    </GuideSection>
  );
}

interface ToldProps {
  effect: AddedEffect | null;
  shown: ShownModule;
}

/** What a module that someone else made says of itself, as plain text. */
function Told({ effect, shown }: ToldProps) {
  const language = useLanguage();
  const { module, name, about } = shown;
  return (
    <div className="prose">
      {toldOf({ module, about, effect, language }).map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <HowToUse effect={effect} module={module} name={name} />
      <ModuleSettingsList module={module} />
    </div>
  );
}
