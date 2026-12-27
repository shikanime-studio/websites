import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Drawing } from "../lib/photo-atoms";
import type { ScopeId } from "../lib/scopes";
import { Spinner } from "@astryxdesign/core/Spinner";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { AudioWaveform, ChartArea, Columns3, Radar } from "lucide-react";
import { selectedDrawingAtom } from "../lib/gallery-atoms";
import { pointedColorAtom, shownScopesAtom } from "../lib/scope-atoms";
import { describeColor, ScopeHints, ScopeIds, ScopeLabels } from "../lib/scopes";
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
      return (
        scopes?.waveform && (
          <Waveform isParade={id === "parade"} />
        )
      );
    case "vectorscope":
      return (
        scopes?.vectorscope && <Vectorscope />
      );
  }
}

/** The colors of the photo as edited, in as many ways as are switched on. */
export function ScopesPanel({ className = "" }: { className?: string }) {
  const drawing = useAtomValue(selectedDrawingAtom);
  const [shown, toggle] = useAtom(shownScopesAtom);

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div
        role="group"
        aria-label="Scopes"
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
              label={ScopeLabels[id]}
              tooltip={ScopeHints[id]}
              isPressed={shown.includes(id)}
              onPressedChange={() => toggle(id)}
            />
          );
        })}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-px">
        {shown.map((id) => (
          <div
            key={id}
            // A circle needs more height than a strip.
            className={`relative min-h-0 overflow-hidden bg-black ${id === "vectorscope" ? "flex-2" : "flex-1"}`}
          >
            {(drawing && pictureOf(id, drawing)) ?? (
              <div className="flex h-full items-center justify-center">
                <Spinner shade="onMedia" aria-label="Loading scope" />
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
      aria-label="Color under the pointer"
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
