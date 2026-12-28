import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { Cells } from "./Cells";

/** Why an artist or a circle would be in Reiya. */
export function ForArtists() {
  const t = useWords();
  return (
    <section id="for-artists" className="flex scroll-mt-16 flex-col gap-6">
      <StudioKicker>{t("home.circles")}</StudioKicker>
      <h2 className="studio-title max-w-2xl">{t("home.circlesTitle")}</h2>
      <p className="text-secondary max-w-xl text-base">
        {t("home.circlesLead")}
      </p>
      <Cells
        cells={[
          {
            title: t("home.friendly"),
            body: t("home.friendlyBody"),
          },
          {
            title: t("home.convention"),
            body: t("home.conventionBody"),
          },
          {
            title: t("home.public"),
            body: t("home.publicBody"),
          },
        ]}
      />
    </section>
  );
}
