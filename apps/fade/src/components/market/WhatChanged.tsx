import type {
  KeptContent,
  WaitingVersion,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { Line } from "../../lib/market/changed-lines";
import { useContentLines } from "../../hooks/market/useContentLines";
import { useWords } from "../../i18n/messages";
import { changedLines, changedPlaces } from "../../lib/market/changed-lines";

interface WhatChangedProps {
  before: NonNullable<WaitingVersion["before"]>;
  after: KeptContent;
}

const marks = { added: "+", removed: "-", same: " " } as const;

/** What a version does otherwise than the one that everyone has. */
export function WhatChanged({ before, after }: WhatChangedProps) {
  const t = useWords();
  const linesOf = useContentLines();
  const places = changedPlaces(
    changedLines(linesOf(before.content), linesOf(after)),
  );
  const label = t("market.changed", { number: before.number });
  return (
    <section className="flex flex-col gap-1">
      <h3 className="studio-label m-0">{label}</h3>
      {places.length === 0 ? (
        <p className="m-0 text-sm">{t("market.changedNot")}</p>
      ) : (
        <div
          aria-label={label}
          className="border-border max-h-96 overflow-auto border font-mono text-xs leading-5"
          role="group"
        >
          {places.map((lines, place) => (
            // eslint-disable-next-line react/index-key -- They never move.
            <Place key={place} lines={lines} />
          ))}
        </div>
      )}
    </section>
  );
}

function Place({ lines }: { lines: readonly Line[] }) {
  const t = useWords();
  return (
    <pre className="border-border m-0 w-max min-w-full border-t p-2 first:border-t-0">
      {lines.map(({ _tag, text }, at) => {
        const line = `${marks[_tag]} ${text}\n`;
        // eslint-disable-next-line react/index-key -- They never move.
        if (_tag === "same") return <span key={at}>{line}</span>;
        const Mark = _tag === "added" ? "ins" : "del";
        return (
          <Mark
            // eslint-disable-next-line react/index-key -- They never move.
            key={at}
            aria-label={t(`market.${_tag}Line`)}
            className={`block no-underline ${_tag === "added" ? "bg-surface font-semibold" : "opacity-80"}`}
          >
            {line}
          </Mark>
        );
      })}
    </pre>
  );
}
