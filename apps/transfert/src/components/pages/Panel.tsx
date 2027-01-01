import type { ReactNode } from "react";
import { StudioFormLoading, StudioTogether } from "@shikanime-studio/design";

interface PanelProps {
  /** The engraved line on top: what this panel is. */
  label: string;
  /** Null until it is known. */
  title: string | null;
  children?: ReactNode;
}

/**
 * The one panel of a page, on the drawing board. It hangs from the top: in the
 * middle, its title would move with all that comes in below it.
 */
export function Panel({ label, title, children }: PanelProps) {
  return (
    <div className="studio-shell py-6 sm:py-20">
      <section className="border-border bg-body mx-auto flex w-full max-w-lg flex-col border">
        <p className="studio-label border-border border-b px-4 py-3 sm:px-6">
          {label}
        </p>
        <div className="flex flex-col gap-5 p-4 sm:p-8">
          <StudioTogether
            isRead={title !== null}
            waiting={<StudioFormLoading />}
          >
            {title !== null && (
              <>
                <h1 className="studio-title">{title}</h1>
                {children}
              </>
            )}
          </StudioTogether>
        </div>
      </section>
    </div>
  );
}
