import type { SVGProps } from "react";

/**
 * Brand marks only. Everything else is a stock icon from `lucide-react`, which
 * this app already depended on; hand-drawing a check or an arrow was upkeep
 * with no payoff. These two stay drawn because no icon set ships them: the
 * sorties mark is the studio's own, and Google's mark is trademarked and must
 * keep its exact geometry and colours.
 */

type MarkProps = SVGProps<SVGSVGElement> & { size?: number };

/**
 * Hairline weight for stock icons. Lucide defaults to 2, which at 13–14px reads
 * as heavy next to 300-weight text; 1.5 matches the marks drawn in this file and
 * keeps the page's weight contrast.
 */
export const ICON_STROKE = 1.5;

/**
 * The sorties mark: two arcs crossing, the moment two calendars agree.
 */
export function SortiesMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <circle cx="9" cy="12" r="6.25" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="15" cy="12" r="6.25" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M12 8.5c1.6 1 2.5 2.2 2.5 3.5s-.9 2.5-2.5 3.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/**
 * Google's mark, at the geometry and colours Google requires. Kept here rather
 * than duplicated per caller so the two sizes cannot drift apart.
 */
export function GoogleMark({ size = 16, ...props }: MarkProps) {
  return (
    <svg
      aria-hidden="true"
      height={size}
      viewBox="0 0 48 48"
      width={size}
      {...props}
    >
      <path
        d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.4 17.6 9.5 24 9.5Z"
        fill="#4285F4"
      />
      <path
        d="M46.9 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.8c-.6 3-2.3 5.5-4.9 7.2l7.6 5.9C44.1 38 46.9 31.9 46.9 24.5Z"
        fill="#34A853"
      />
      <path
        d="M10.4 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6.1a24 24 0 0 0 0 21.6l7.8-6.1Z"
        fill="#FBBC05"
      />
      <path
        d="M24 48c6.2 0 11.5-2 15.5-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.9 2.3-6.4 0-11.7-3.9-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48Z"
        fill="#EA4335"
      />
    </svg>
  );
}
