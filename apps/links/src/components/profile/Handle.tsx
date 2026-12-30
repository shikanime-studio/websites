import type { CSSProperties } from "react";
import { Fragment } from "react";

/** As wide as a letter is, in Inter at this weight, with room to spare. */
const LetterWidth = 0.53;

/**
 * A handle on one line: a long one is written smaller, by the width of the box
 * around it, which is a `@container`. Where even that is not enough, it breaks
 * at a dot.
 */
export function Handle({ handle }: { handle: string }) {
  const size: CSSProperties = {
    fontSize: `clamp(0.8125rem, ${(100 / (LetterWidth * (handle.length + 1))).toFixed(2)}cqi, 1.5rem)`,
  };
  return (
    <h1 className="studio-title leading-[1.05] wrap-anywhere" style={size}>
      @
      {handle.split(".").map((part, index) => (
        <Fragment key={part}>
          {index > 0 && (
            <>
              <wbr />.
            </>
          )}
          {part}
        </Fragment>
      ))}
    </h1>
  );
}
