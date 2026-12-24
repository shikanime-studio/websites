const PANELS = [
  {
    title: "Track merch",
    body: "Follow characters and artists to hear about new drops first.",
    tone: "bg-accent-bg",
  },
  {
    title: "Conventions & pop-ups",
    body: "See where the booths will be, before the weekend starts.",
    tone: "bg-(--studio-sky)",
  },
  {
    title: "Community wishlists",
    body: "Vote for the pieces you want to see in your region.",
    tone: "bg-(--studio-sun)",
  },
];

/** Three panels in the site's three colours instead of stock placeholders:
 *  the point is the labels, not the photography. */
export function Hero() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">
        Find your favourite merch at your conventions
      </h1>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PANELS.map((panel) => (
          <div
            className={`border-border-strong flex min-h-40 flex-col justify-end border ${panel.tone} p-6 text-black`}
            key={panel.title}
          >
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-xl font-extrabold text-black">
                {panel.title}
              </h2>
              <p className="max-w-[28ch] text-sm text-black">{panel.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
