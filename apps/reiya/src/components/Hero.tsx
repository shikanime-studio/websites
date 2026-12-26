const PANELS = [
  {
    title: "Track merch",
    body: "Follow characters and artists to hear about new drops first.",
  },
  {
    title: "Conventions & pop-ups",
    body: "See where the booths will be, before the weekend starts.",
  },
  {
    title: "Community wishlists",
    body: "Vote for the pieces you want to see in your region.",
  },
];

/** What Explore is for: three cells of the panel instead of stock pictures. */
export function Hero() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="studio-title max-w-3xl">
        Find your favourite merch at your conventions
      </h1>

      <div className="studio-grid">
        {PANELS.map((panel, index) => (
          <div className="studio-cell" key={panel.title}>
            <span className="studio-label">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h2 className="studio-heading text-xl">{panel.title}</h2>
            <p className="text-secondary text-sm">{panel.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
