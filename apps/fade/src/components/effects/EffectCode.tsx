import type { OwnEffect } from "../../lib/effects/own-effects";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Download, X } from "lucide-react";
import { useRef, useState } from "react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useWords } from "../../i18n/messages";
import { idIn, placeOfLine } from "../../lib/effects/own-effects";
import {
  effectActionAtom,
  makeEffectAtom,
  openEffectAtom,
  troubleAtom,
} from "../../lib/effects/write-effects";
import { saveText } from "../../lib/export/export";
import { TroubleText } from "./TroubleText";

/** The code of the effect that is open. The photo follows what is typed. */
export function EffectCode() {
  const t = useWords();
  const effect = useAtomValue(openEffectAtom);
  if (!effect) return <EmptyState title={t("panel.nothing")} isCompact />;
  return <CodeOf key={effect.key} effect={effect} />;
}

/** Goes to a line, a little below the top of what is on screen. */
function goToLine(area: HTMLTextAreaElement, source: string, line: number) {
  const lines = source.split("\n").length;
  area.focus();
  area.setSelectionRange(...placeOfLine(source, line));
  // Browsers leave a selection where it is.
  area.scrollTop = (area.scrollHeight * (line - 3)) / lines;
}

function CodeOf({ effect }: { effect: OwnEffect }) {
  const t = useWords();
  const name = useEffectName()(effect);
  const dispatch = useAtomSet(effectActionAtom);
  const ref = useRef<HTMLTextAreaElement>(null);
  // What is typed shows at once, and is kept a moment later.
  const [source, setSource] = useState(effect.source);

  return (
    <div className="flex flex-col gap-3 p-4">
      <CodeHeader name={name} source={source} />
      <State
        effect={effect}
        onLine={(line) => ref.current && goToLine(ref.current, source, line)}
      />
      <textarea
        ref={ref}
        aria-label={t("effects.codeOf", { name })}
        autoCapitalize="off"
        autoComplete="off"
        className="border-border-strong bg-body focus-visible:outline-accent w-full resize-y border p-3 font-mono text-xs leading-5 whitespace-pre [font-variant-ligatures:none] focus-visible:outline-2"
        rows={24}
        spellCheck={false}
        value={source}
        onChange={({ target }) => {
          setSource(target.value);
          dispatch({ _tag: "write", key: effect.key, source: target.value });
        }}
      />
    </div>
  );
}

function CodeHeader({ name, source }: { name: string; source: string }) {
  const t = useWords();
  const open = useAtomSet(openEffectAtom);
  return (
    <div className="flex items-center gap-1">
      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      <StudioIconButton
        icon={<Download className="h-4 w-4" />}
        label={t("effects.download")}
        size="sm"
        variant="ghost"
        onClick={() => saveText(`${idIn(source) ?? "effect"}.ts`, source)}
      />
      <StudioIconButton
        icon={<X className="h-4 w-4" />}
        label={t("effects.close")}
        size="sm"
        variant="ghost"
        onClick={() => open(null)}
      />
    </div>
  );
}

/** Whether the text is an effect by now, and why not. */
function State({
  effect: { key, effect },
  onLine,
}: {
  effect: OwnEffect;
  onLine: (line: number) => void;
}) {
  const t = useWords();
  const trouble = useAtomValue(troubleAtom(key));
  const { waiting } = useAtomValue(makeEffectAtom(key));
  const line = trouble?.line;
  return (
    <div className="flex flex-col items-start gap-2">
      <div role="status" className="flex flex-col gap-1">
        {waiting ? (
          <Text type="supporting">{t("effects.making")}</Text>
        ) : trouble ? (
          <>
            <TroubleText trouble={trouble} />
            {effect && <Text type="supporting">{t("effects.still")}</Text>}
          </>
        ) : (
          effect && <Text type="supporting">{t("effects.ready")}</Text>
        )}
      </div>
      {!waiting && line !== undefined && (
        <Button
          label={t("effects.line", { line })}
          size="sm"
          variant="secondary"
          onClick={() => onLine(line)}
        />
      )}
    </div>
  );
}
