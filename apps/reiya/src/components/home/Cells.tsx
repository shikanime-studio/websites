interface Cell {
  title: string;
  body: string;
}

/** A title and a few words each, side by side. */
export function Cells({ cells }: { cells: readonly Cell[] }) {
  return (
    <div className="studio-grid">
      {cells.map(({ title, body }) => (
        <div className="studio-cell" key={title}>
          <h3 className="studio-heading text-xl">{title}</h3>
          <p className="text-secondary text-sm">{body}</p>
        </div>
      ))}
    </div>
  );
}
