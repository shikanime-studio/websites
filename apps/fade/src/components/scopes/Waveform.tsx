import { useAtomValue } from "@effect/atom-react";
import { ScopeSize } from "@shikanime-studio/images";
import { useCallback } from "react";
import { useWords } from "../../i18n/messages";
import { scopesAtom } from "../../lib/photos/gallery-atoms";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";
import { paradePixels, waveformPixels } from "../../lib/scopes/scopes";
import { ScopePicture } from "./ScopePicture";

const Lines = [25, 50, 75];

interface WaveformProps {
  /** Whether red, green and blue are beside each other. */
  isParade?: boolean;
}

/** The levels of the photo from left to right, from black at the bottom. */
export function Waveform({ isParade = false }: WaveformProps) {
  const t = useWords();
  const waveform = useAtomValue(scopesAtom)?.waveform;
  const paint = useCallback(
    () => (isParade ? paradePixels : waveformPixels)(waveform!),
    [isParade, waveform],
  );
  if (!waveform) return null;
  return (
    <>
      <ScopePicture
        label={t(isParade ? "scope.parade.plot" : "scope.waveform")}
        paint={paint}
        width={isParade ? ScopeSize * 3 : ScopeSize}
        height={ScopeSize}
      />
      {Lines.map((level) => (
        <div
          key={level}
          className="pointer-events-none absolute inset-x-0 border-t border-white/20"
          style={{ bottom: `${level}%` }}
        >
          <span className="absolute right-1 font-mono text-[9px] text-white/50">
            {level}
          </span>
        </div>
      ))}
      <WaveformMarks isParade={isParade} />
    </>
  );
}

const MarkColors = ["#ff5c5c", "#4ade80", "#60a5fa"] as const;

/** Where the color under the pointer is. */
function WaveformMarks({ isParade }: { isParade: boolean }) {
  const pointed = useAtomValue(pointedColorAtom);
  if (!pointed) return null;
  return MarkColors.map((color, i) => (
    <span
      key={color}
      data-mark
      className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full border border-white"
      style={{
        background: color,
        bottom: `${pointed.color[i]! * 100}%`,
        left: `${(isParade ? (i + pointed.x) / 3 : pointed.x) * 100}%`,
      }}
    />
  ));
}
