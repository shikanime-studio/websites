import type { EffectModule, NewModule } from "../../lib/plugins/modules";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { useWords } from "../../i18n/messages";
import { ContentText } from "../market/ContentText";

const Listed =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects/listed";

/** What one that Fade doesn't come with can do, and where to read it. */
export function ModuleReach({ module }: { module: EffectModule | NewModule }) {
  const t = useWords();
  const { listed } = module;
  const isPreset = listed?._tag === "preset";
  return (
    <section className="border-border flex flex-col gap-1 border p-3">
      <h2 className="studio-label m-0">{t("plugins.reach")}</h2>
      <p className="m-0 text-sm">
        {t(isPreset ? "plugins.reachPreset" : "plugins.reachEffect")}
      </p>
      <p className="studio-setting__hint m-0">{t("plugins.reachNot")}</p>
      {listed && isSharedModule(listed.id) && <ContentText content={listed} />}
      {listed && !isSharedModule(listed.id) && (
        <StudioLeavingLink
          className="flex min-h-11 items-center text-sm underline sm:min-h-0"
          href={`${Listed}/${listed.id}`}
        >
          {t(isPreset ? "plugins.settings" : "plugins.code")}
        </StudioLeavingLink>
      )}
    </section>
  );
}
