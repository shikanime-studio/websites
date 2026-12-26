import { useTranslator } from "@astryxdesign/core/i18n";
import { Viewfinder } from "../Viewfinder";

/** A commission as Hikari follows it, seen through the camera. */
export function HeroArt() {
  const t = useTranslator();

  return (
    <div
      aria-hidden="true"
      className="studio-inverse mx-auto w-full border border-(--studio-hairline) max-w-md select-none lg:mr-0"
    >
      <div className="border-(--studio-hairline) flex items-center justify-between border-b px-5 py-3">
        <span className="studio-label">{t("landing.previewCommission")}</span>
        <span className="studio-label">3 / 5</span>
      </div>
      <Viewfinder className="block w-full" />
      <div className="border-(--studio-hairline) flex flex-col gap-4 border-t p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="studio-heading">C108 · 14:30</p>
            <p className="text-sm text-(--studio-muted)">
              {t("landing.previewMap")}
            </p>
          </div>
          <span className="studio-label flex items-center gap-2">
            <span className="studio-led" />
            {t("status.scheduled")}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          <span className="studio-step" data-state="done" />
          <span className="studio-step" data-state="done" />
          <span className="studio-step" data-state="current" />
          <span className="studio-step" />
          <span className="studio-step" />
        </div>
      </div>
    </div>
  );
}
