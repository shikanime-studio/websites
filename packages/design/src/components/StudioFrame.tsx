import type { ReactNode } from "react";

/** The frame of every page: header, page and footer on the drawing board. */
export function StudioFrame({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="studio-frame studio-blueprint">
      {header}
      <main className="studio-frame__page">{children}</main>
      {footer}
    </div>
  );
}
