import type { ReactNode } from "react";

interface StudioHeroProps {
  /** The kicker, the title, a sentence and one key. */
  children: ReactNode;
  /** What stands beside the words, in place of the sight. */
  figure?: ReactNode;
}

/** The opening of a front page: the drawing board, with its sight. */
export function StudioHero({ children, figure }: StudioHeroProps) {
  return (
    <section className="studio-hero studio-blueprint">
      <div
        className={`studio-shell studio-hero__inner${figure ? " studio-hero__inner--split" : ""}`}
      >
        {figure ? (
          <>
            <div className="studio-hero__words">{children}</div>
            {figure}
          </>
        ) : (
          <>
            <svg
              aria-hidden="true"
              className="studio-reticle studio-hero__reticle"
              viewBox="0 0 120 120"
            >
              <circle cx="60" cy="60" r="46" strokeDasharray="3 3" />
              <circle cx="60" cy="60" r="18" />
              <path d="M60 0V120M0 60H120" />
              <rect
                fill="var(--studio-signal)"
                height="6"
                stroke="none"
                width="6"
                x="57"
                y="57"
              />
            </svg>
            {children}
          </>
        )}
      </div>
    </section>
  );
}
