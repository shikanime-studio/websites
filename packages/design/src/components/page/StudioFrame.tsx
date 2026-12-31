import type { ReactNode } from "react";
import { PageId } from "../navigation/page-id";

/**
 * The frame of every page: header and page on the drawing board, whose lines
 * stay beside the page, and on a phone the app's tabs, a `StudioTabBar`, at its
 * foot.
 */
export function StudioFrame({
  header,
  tabs,
  children,
}: {
  /** The bar on top, most often `StudioHeader`. */
  header: ReactNode;
  /** The bar at the foot of a phone, most often `StudioTabBar`. */
  tabs?: ReactNode;
  /** The open page. */
  children: ReactNode;
}) {
  return (
    <div className="studio-frame">
      {header}
      <main className="studio-frame__page" id={PageId}>
        {children}
      </main>
      {tabs}
    </div>
  );
}
