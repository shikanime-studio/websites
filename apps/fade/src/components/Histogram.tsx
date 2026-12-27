import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../i18n/messages";
import { selectedDrawingAtom } from "../lib/gallery-atoms";

interface HistogramProps {
  className?: string;
}

function HistogramSkeleton({ className = "" }: { className?: string }) {
  const t = useWords();
  return (
    <div
      className={`relative flex h-32 w-full items-center justify-center overflow-hidden bg-overlay ${className}`}
    >
      <Spinner aria-label={t("histogram.loading")} />
    </div>
  );
}

/** The levels of the photo as edited. */
export function Histogram({ className = "" }: HistogramProps) {
  const drawing = useAtomValue(selectedDrawingAtom);
  const data = drawing?.histogram;
  if (!data) return <HistogramSkeleton className={className} />;

  return (
    <div
      className={`relative h-32 w-full overflow-hidden bg-black ${className}`}
    >
      <svg
        viewBox="0 0 256 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <g>
          <path
            d={`M0,100 ${data.r
              .map((v, i) => `L${i.toString()},${(100 - v).toString()}`)
              .join(" ")} L255,100 Z`}
            fill="#ff0000"
            className="opacity-80"
            style={{ mixBlendMode: "screen" }}
          />
          <path
            d={`M0,100 ${data.g
              .map((v, i) => `L${i.toString()},${(100 - v).toString()}`)
              .join(" ")} L255,100 Z`}
            fill="#00ff00"
            className="opacity-80"
            style={{ mixBlendMode: "screen" }}
          />
          <path
            d={`M0,100 ${data.b
              .map((v, i) => `L${i.toString()},${(100 - v).toString()}`)
              .join(" ")} L255,100 Z`}
            fill="#0000ff"
            className="opacity-80"
            style={{ mixBlendMode: "screen" }}
          />
        </g>
      </svg>
    </div>
  );
}
