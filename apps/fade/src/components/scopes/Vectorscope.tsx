import { useAtom, useAtomValue } from "@effect/atom-react";
import { ScopeSize } from "@shikanime-studio/images";
import { useCallback } from "react";
import { useWords } from "../../i18n/messages";
import { scopesAtom } from "../../lib/photos/gallery-atoms";
import {
  isVectorscopeCloseAtom,
  pointedColorAtom,
} from "../../lib/scopes/scope-atoms";
import {
  placeOnVectorscope,
  SkinTone,
  Targets,
  vectorscopePixels,
} from "../../lib/scopes/scopes";
import { ScopePicture } from "./ScopePicture";

/** How much larger the middle is when it is looked at closely. */
const Closer = 2.5;

/** The hues of the photo around the middle, further out the stronger. */
export function Vectorscope() {
  const t = useWords();
  const vectorscope = useAtomValue(scopesAtom)?.vectorscope;
  const [isClose, setIsClose] = useAtom(isVectorscopeCloseAtom);
  const paint = useCallback(
    () => vectorscopePixels(vectorscope!),
    [vectorscope],
  );
  if (!vectorscope) return null;
  const scale = isClose ? Closer : 1;
  return (
    <div className="flex h-full items-center justify-center overflow-hidden [container-type:size]">
      <div className="relative size-[100cqmin] shrink-0">
        <div className="absolute inset-0" style={{ scale }}>
          <ScopePicture
            label={t("scope.vectorscope")}
            paint={paint}
            width={ScopeSize}
            height={ScopeSize}
          />
          <Graticule scale={scale} />
        </div>
      </div>
      <button
        type="button"
        aria-pressed={isClose}
        aria-label={`${t("scope.closer")} ${Closer}×`}
        title={t("scope.closerHint")}
        className="absolute right-1 bottom-1 cursor-pointer border border-white/30 px-1 font-mono text-xs text-white/70 aria-pressed:bg-white aria-pressed:text-black"
        onClick={() => setIsClose(!isClose)}
      >
        {`${Closer}×`}
      </button>
    </div>
  );
}

const Box = 5;

/** The six colors of a test chart, the line of skin tones, and the pointer. */
function Graticule({ scale }: { scale: number }) {
  const t = useWords();
  const pointed = useAtomValue(pointedColorAtom);
  const mark = pointed && placeOnVectorscope(pointed.color);
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className="absolute inset-0 h-full w-full overflow-visible"
      fill="none"
      strokeWidth={0.5 / scale}
    >
      <circle cx={50} cy={50} r={49.5} className="stroke-white/25" />
      <path d="M50,0V100M0,50H100" className="stroke-white/15" />
      <path
        d={`M50,50L${SkinTone.x * 100},${SkinTone.y * 100}`}
        className="stroke-white/60"
      >
        <title>{t("scope.skin")}</title>
      </path>
      {Targets.map((target) => (
        <TargetBox key={target.label} {...target} />
      ))}
      {mark && (
        <circle
          data-mark
          cx={mark.x * 100}
          cy={mark.y * 100}
          r={3 / scale}
          strokeWidth={1 / scale}
          className="stroke-white"
        />
      )}
    </svg>
  );
}

function TargetBox({ label, x, y }: (typeof Targets)[number]) {
  return (
    <g>
      <rect
        x={x * 100 - Box / 2}
        y={y * 100 - Box / 2}
        width={Box}
        height={Box}
        className="stroke-white/50"
      />
      <text
        x={x * 100 + (x < 0.5 ? -5 : 5)}
        y={y * 100 + 2}
        textAnchor="middle"
        fontSize={6}
        className="fill-white/60"
      >
        {label}
      </text>
    </g>
  );
}
