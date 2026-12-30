export interface StudioCell {
  title: string;
  body: string;
}

/** A title and a few words each, side by side, in cells that share a line. */
export function StudioCells({
  cells,
  level = 3,
  isOrdered = false,
}: {
  cells: readonly StudioCell[];
  /** The rank of the titles, one below the title that they stand under. */
  level?: 2 | 3;
  /** Whether they are steps that follow each other. They are then counted. */
  isOrdered?: boolean;
}) {
  const List = isOrdered ? "ol" : "ul";
  const Title = `h${level}` as const;
  return (
    <List className="studio-grid">
      {cells.map(({ title, body }, index) => (
        <li className="studio-cell" key={title}>
          {isOrdered ? (
            <span aria-hidden="true" className="studio-label">
              {index + 1}
            </span>
          ) : null}
          <Title className="studio-heading studio-cell__title">{title}</Title>
          <p className="studio-cell__body">{body}</p>
        </li>
      ))}
    </List>
  );
}
