import type { ReactNode } from "react";

/**
 * The frame of every page: header and page on the drawing board, and on a phone
 * the app's tabs, a `StudioTabBar`, at its foot.
 */
export function StudioFrame({
  header,
  tabs,
  children,
}: {
  header: ReactNode;
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="studio-frame studio-blueprint">
      {header}
      <main className="studio-frame__page">{children}</main>
      {tabs}
    </div>
  );
}
