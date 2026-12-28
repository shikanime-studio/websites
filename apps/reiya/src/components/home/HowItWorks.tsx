import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { Cells } from "./Cells";

/** What there is to do in Reiya. */
export function HowItWorks() {
  const t = useWords();
  return (
    <section className="flex flex-col gap-6">
      <StudioKicker>{t("home.how")}</StudioKicker>
      <h2 className="studio-title">{t("home.howTitle")}</h2>
      <p className="text-secondary max-w-xl text-base">{t("home.howLead")}</p>
      <Cells
        cells={[
          {
            title: t("nav.explore"),
            body: t("home.exploreBody"),
          },
          {
            title: t("home.follow"),
            body: t("home.followBody"),
          },
          {
            title: t("home.plan"),
            body: t("home.planBody"),
          },
        ]}
      />
    </section>
  );
}
