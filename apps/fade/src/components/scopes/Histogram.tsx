import type { Histogram as Levels } from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";

const Channels = [
  ["r", "#ff0000"],
  ["g", "#00ff00"],
  ["b", "#0000ff"],
] as const;

/** How often each level occurs in the photo as edited. */
export function Histogram({ histogram }: { histogram: Levels }) {
  const pointed = useAtomValue(pointedColorAtom);
  const t = useWords();
  return (
    <svg
      viewBox="0 0 256 100"
      role="img"
      aria-label={t("scope.histogram.plot")}
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
    >
      {Channels.map(([channel, color]) => (
        <path
          key={channel}
          d={`M0,100 ${histogram[channel]
            .map((v, i) => `L${i},${100 - v}`)
            .join(" ")} L255,100 Z`}
          fill={color}
          className="opacity-80"
          style={{ mixBlendMode: "screen" }}
        />
      ))}
      {pointed?.color.map((level, i) => (
        <path
          key={Channels[i]![0]}
          data-mark
          d={`M${level * 255},0V100`}
          stroke={Channels[i]![1]}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          style={{ mixBlendMode: "screen" }}
        />
      ))}
    </svg>
  );
}
