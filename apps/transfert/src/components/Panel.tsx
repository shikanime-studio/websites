import type { ReactNode } from "react";

interface PanelProps {
  /** The engraved line on top: what this panel is. */
  label: string;
  title: string;
  children?: ReactNode;
}

/** The one panel of a page, on the drawing board. */
export function Panel({ label, title, children }: PanelProps) {
  return (
    <div className="studio-shell py-12 sm:py-20">
      <section className="border-border bg-body mx-auto flex w-full max-w-lg flex-col border">
        <p className="studio-label border-border border-b px-6 py-3">{label}</p>
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <h1 className="studio-title">{title}</h1>
          {children}
        </div>
      </section>
    </div>
  );
}
