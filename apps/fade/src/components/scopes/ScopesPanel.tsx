import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Drawing } from "../../lib/photos/photo-atoms";
import type { ScopeId } from "../../lib/scopes/scopes";
import { Spinner } from "@astryxdesign/core/Spinner";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { AudioWaveform, ChartArea, Columns3, Radar } from "lucide-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import {
  hasNoGpuAtom,
  selectedDrawingAtom,
} from "../../lib/photos/gallery-atoms";
import {
  pointedColorAtom,
  shownScopesAtom,
} from "../../lib/scopes/scope-atoms";
import { describeColor, ScopeIds } from "../../lib/scopes/scopes";
import { Histogram } from "./Histogram";
import { Vectorscope } from "./Vectorscope";
import { Waveform } from "./Waveform";

const Icons: Readonly<Record<ScopeId, LucideIcon>> = {
  histogram: ChartArea,
  waveform: AudioWaveform,
  parade: Columns3,
  vectorscope: Radar,
};

/** What a scope shows of a drawing, or nothing before it has been counted. */
function pictureOf(id: ScopeId, { histogram, scopes }: Drawing): ReactNode {
  switch (id) {
    case "histogram":
      return histogram && <Histogram histogram={histogram} />;
    case "waveform":
    case "parade":
      return scopes?.waveform && <Waveform isParade={id === "parade"} />;
    case "vectorscope":
      return scopes?.vectorscope && <Vectorscope />;
  }
}

/** The colors of the photo as edited, in as many ways as are switched on. */
export function ScopesPanel({ className = "" }: { className?: string }) {
  const t = useWords();
  const drawing = useAtomValue(selectedDrawingAtom);
  const [shown, toggle] = useAtom(shownScopesAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const noGpu = useId();

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div
        role="group"
        aria-label={t("panel.scopes")}
        aria-describedby={hasNoGpu ? noGpu : undefined}
        className="border-border flex shrink-0 gap-1 border-b px-3 py-1"
      >
        {ScopeIds.map((id) => {
          const Icon = Icons[id];
          return (
            <ToggleButton
              key={id}
              size="sm"
              icon={<Icon className="h-4 w-4" />}
              isIconOnly
              label={t(`scope.${id}`)}
              tooltip={t(`scope.${id}.hint`)}
              isDisabled={hasNoGpu}
              isPressed={shown.includes(id)}
              onPressedChange={() => toggle(id)}
            />
          );
        })}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-px">
        {hasNoGpu && (
          <p id={noGpu} className="text-secondary m-0 p-3 text-xs">
            {t("scope.noGpu")}
          </p>
        )}
        {(hasNoGpu ? [] : shown).map((id) => (
          <div
            key={id}
            // A circle needs more height than a strip.
            className={`relative min-h-0 overflow-hidden bg-black ${id === "vectorscope" ? "flex-2" : "flex-1"}`}
          >
            {(drawing && pictureOf(id, drawing)) ?? (
              <div className="flex h-full items-center justify-center">
                <Spinner shade="onMedia" aria-label={t("scope.loading")} />
              </div>
            )}
          </div>
        ))}
      </div>
      <Readout />
    </div>
  );
}

/** The color under the pointer, in numbers. */
function Readout() {
  const t = useWords();
  const pointed = useAtomValue(pointedColorAtom);
  const levels = pointed?.color.map((level) => Math.round(level * 255));
  const { hue, saturation, brightness } = pointed
    ? describeColor(pointed.color)
    : {};
  const values = [
    ["R", levels?.[0]],
    ["G", levels?.[1]],
    ["B", levels?.[2]],
    ["H", hue],
    ["S", saturation],
    ["L", brightness],
  ] as const;
  return (
    <dl
      aria-label={t("scope.pointed")}
      className="border-border text-secondary m-0 flex h-6 shrink-0 items-center gap-2 border-t px-2 font-mono text-[10px] tabular-nums"
    >
      <span
        className="border-border h-3 w-3 shrink-0 border"
        style={{ background: levels && `rgb(${levels.join(" ")})` }}
      />
      {values.map(([name, value]) => (
        <div key={name} className="flex flex-1 gap-1">
          <dt>{name}</dt>
          <dd className="m-0">{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}
