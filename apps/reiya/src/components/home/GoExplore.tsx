import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** The end of the page, for who read it all. */
export function GoExplore() {
  const t = useWords();
  return (
    <section className="border-border flex flex-wrap items-end justify-between gap-6 border-t pt-8">
      <div className="flex flex-col gap-3">
        <h2 className="studio-title">{t("home.ready")}</h2>
        <p className="text-secondary max-w-2xl text-base">
          {t("home.readyBody")}
        </p>
      </div>
      <Button
        href="/explore"
        label={t("home.go")}
        size="lg"
        variant="primary"
      />
    </section>
  );
}
