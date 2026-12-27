import { StudioPageHeader } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

const PANELS = [
  {
    title: "hero.trackTitle",
    body: "hero.trackBody",
  },
  {
    title: "hero.eventsTitle",
    body: "hero.eventsBody",
  },
  {
    title: "hero.wishTitle",
    body: "hero.wishBody",
  },
] as const;

/** What Explore is for: three cells of the panel instead of stock pictures. */
export function Hero() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-6">
      <StudioPageHeader
        kicker={t("nav.explore")}
        title={t("hero.title")}
      />

      <div className="studio-grid">
        {PANELS.map((panel) => (
          <div className="studio-cell" key={panel.title}>
            <h2 className="studio-heading text-xl">{t(panel.title)}</h2>
            <p className="text-secondary text-sm">{t(panel.body)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
