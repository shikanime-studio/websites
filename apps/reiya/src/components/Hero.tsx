import { StudioPageHeader } from "@shikanime-studio/design";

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
      <StudioPageHeader
        kicker="Explore"
        title="Find your favourite merch at your conventions"
      />

      <div className="studio-grid">
        {PANELS.map((panel) => (
          <div className="studio-cell" key={panel.title}>
            <h2 className="studio-heading text-xl">{panel.title}</h2>
            <p className="text-secondary text-sm">{panel.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
