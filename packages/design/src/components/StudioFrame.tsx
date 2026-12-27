import type { ReactNode } from "react";

/**
 * The frame of every page: header, page and footer on the drawing board, and
 * on a phone the app's tabs, a `StudioTabBar`, at its foot.
 */
export function StudioFrame({
  header,
  footer,
  tabs,
  children,
}: {
  header: ReactNode;
  /** Left out by an editor, whose photo needs the room. */
  footer?: ReactNode;
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="studio-frame studio-blueprint">
      {header}
      <main className="studio-frame__page">{children}</main>
      {footer}
      {tabs}
    </div>
  );
}
