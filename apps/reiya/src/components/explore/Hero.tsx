import { StudioCells, StudioPageHeader } from "@shikanime-studio/design";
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
      <StudioPageHeader kicker={t("nav.explore")} title={t("hero.title")} />

      <StudioCells
        cells={PANELS.map(({ title, body }) => ({
          title: t(title),
          body: t(body),
        }))}
        level={2}
      />
    </div>
  );
}
