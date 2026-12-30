import type { ReactNode } from "react";
import { StudioKicker } from "./StudioKicker";

/** How a page begins: where it stands, its title, a line, what to do. */
export function StudioPageHeader({
  kicker,
  title,
  lede,
  actions,
}: {
  /** The small label over the title. */
  kicker?: ReactNode;
  /** What the page is, as its `h1`. */
  title: ReactNode;
  /** A sentence under the title. */
  lede?: ReactNode;
  /** The keys of the page, beside the title. */
  actions?: ReactNode;
}) {
  return (
    <header className="studio-page__header">
      {kicker ? <StudioKicker>{kicker}</StudioKicker> : null}
      <div className="studio-page__heading">
        <h1 className="studio-title">{title}</h1>
        {actions ? <div className="studio-page__actions">{actions}</div> : null}
      </div>
      {lede ? <p className="studio-page__lede">{lede}</p> : null}
    </header>
  );
}
