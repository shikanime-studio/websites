import { Button } from "@astryxdesign/core/Button";
import { useTranslator } from "@astryxdesign/core/i18n";
import { ArrowLeft } from "./icons";

export function NotFoundView() {
  const t = useTranslator();

  return (
    <div className="studio-shell flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="studio-heading text-[clamp(4rem,12vw,7rem)] leading-none">
        404
      </p>
      <h1 className="studio-heading mt-4 text-[clamp(1.6rem,3vw,2.2rem)]">
        {t("notfound.title")}
      </h1>
      <p className="text-secondary mt-3 text-[13.5px]">{t("notfound.body")}</p>
      <div className="mt-7">
        <Button
          href="/"
          icon={<ArrowLeft />}
          label={t("notfound.home")}
          variant="primary"
        />
      </div>
    </div>
  );
}
