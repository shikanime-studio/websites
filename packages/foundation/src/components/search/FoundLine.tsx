import type { Found } from "../../search/search";
import { Text } from "@astryxdesign/core/Text";
import { StudioLeaving } from "@shikanime-studio/design";

/** A part of a text, with what was looked for in it. */
function Excerpt({ pieces }: { pieces: NonNullable<Found["excerpt"]> }) {
  return (
    <Text maxLines={2} type="supporting">
      {pieces.map(({ at, isFound, text }) =>
        isFound ? (
          <mark key={at} className="text-primary bg-transparent font-bold">
            {text}
          </mark>
        ) : (
          text
        ),
      )}
    </Text>
  );
}

/** One result: its icon, its name, and what tells it from others. */
export function FoundLine({
  found: { amount, detail, excerpt, icon, label, leadsTo, range },
}: {
  found: Found;
}) {
  return (
    <span className="flex w-full items-center gap-3">
      {icon && (
        <span
          aria-hidden
          className="text-secondary flex size-4 shrink-0 items-center justify-center [&>svg]:size-4"
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        {/* The detail goes below the name where both don't fit on a line. */}
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span className="max-w-full grow truncate">
            {amount === undefined || !range ? label : range.labelAt(amount)}
          </span>
          {detail && (
            <Text maxLines={1} type="supporting">
              {detail}
            </Text>
          )}
        </span>
        {excerpt && <Excerpt pieces={excerpt} />}
      </span>
      {leadsTo !== undefined && <StudioLeaving to={leadsTo} />}
    </span>
  );
}
