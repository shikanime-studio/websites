import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";
import { describeColor } from "../../lib/scopes/scopes";

/** Red, green and blue, then hue, saturation and lightness. */
type Value = "R" | "G" | "B" | "H" | "S" | "L";

/** The color under the pointer, in numbers. */
export function Readout({ values }: { values: readonly Value[] }) {
  const t = useWords();
  const pointed = useAtomValue(pointedColorAtom);
  const levels = pointed?.color.map((level) => Math.round(level * 255));
  const { hue, saturation, brightness } = pointed
    ? describeColor(pointed.color)
    : {};
  const all: Readonly<Record<Value, number | undefined>> = {
    ...{ R: levels?.[0], G: levels?.[1], B: levels?.[2] },
    ...{ H: hue, S: saturation, L: brightness },
  };
  return (
    <div className="border-border text-secondary flex h-6 shrink-0 items-center gap-2 border-t px-2 font-mono text-xs tabular-nums">
      <span
        className="border-border h-3 w-3 shrink-0 border"
        style={{ background: levels && `rgb(${levels.join(" ")})` }}
      />
      <dl
        aria-label={t("scope.pointed")}
        className="m-0 flex flex-1 items-center gap-2"
      >
        {values.map((name) => (
          <div key={name} className="flex flex-1 gap-1">
            <dt>{name}</dt>
            <dd className="m-0">{all[name] ?? "–"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
