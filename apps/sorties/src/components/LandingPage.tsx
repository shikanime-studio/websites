import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioHero, StudioKicker } from "@shikanime-studio/design";
import { SiteFooter } from "./Footer";
import { SignInButton } from "./SignInButton";

const STEPS = ["step1", "step2", "step3"] as const;
const KINDS = ["shoot", "outing"] as const;

export function LandingPage() {
  const t = useTranslator();

  return (
    <>
      <StudioHero>
        <StudioKicker>{t("landing.eyebrow")}</StudioKicker>
        <h1 className="studio-display max-w-4xl">{t("landing.title")}</h1>
        <p className="studio-lede">{t("landing.body")}</p>
        <SignInButton />
      </StudioHero>

      <section className="studio-shell flex flex-col gap-8 py-16 md:py-24">
        <div className="flex flex-col gap-4">
          <StudioKicker index="01">{t("landing.howTitle")}</StudioKicker>
          <h2 className="studio-title">{t("landing.howHeading")}</h2>
        </div>
        <ol className="studio-grid">
          {STEPS.map((step, index) => (
            <li className="studio-cell" key={step}>
              <span className="studio-label">{index + 1}</span>
              <h3 className="text-lg font-semibold">
                {t(`landing.${step}Title`)}
              </h3>
              <p className="text-secondary text-sm">
                {t(`landing.${step}Body`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-border border-t">
        <div className="studio-shell flex flex-col gap-8 py-16 md:py-24">
          <div className="flex flex-col gap-4">
            <StudioKicker index="02">{t("landing.kindsTitle")}</StudioKicker>
            <h2 className="studio-title">{t("landing.kindsHeading")}</h2>
          </div>
          <ul className="studio-grid">
            {KINDS.map((kind) => (
              <li className="studio-cell" key={kind}>
                <h3 className="text-lg font-semibold">{t(`kind.${kind}`)}</h3>
                <p className="text-secondary text-sm">
                  {t(`landing.${kind}Body`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
