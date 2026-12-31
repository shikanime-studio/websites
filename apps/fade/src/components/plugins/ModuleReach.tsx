import type {
  ActionModule,
  EffectModule,
  NewModule,
} from "../../lib/plugins/modules";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { useWords } from "../../i18n/messages";
import { ContentText } from "../market/ContentText";

const Listed =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects/listed";

const Reaches = {
  action: "plugins.reachAction",
  effect: "plugins.reachEffect",
  preset: "plugins.reachPreset",
} as const;

interface ModuleReachProps {
  module: ActionModule | EffectModule | NewModule;
}

/** What one that Fade doesn't come with can do, and where to read it. */
export function ModuleReach({ module }: ModuleReachProps) {
  const t = useWords();
  const { listed } = module;
  const kind = module._tag === "new" ? module.listed._tag : module._tag;
  return (
    <section className="border-border flex flex-col gap-1 border p-3">
      <h2 className="studio-label m-0">{t("plugins.reach")}</h2>
      <p className="m-0 text-sm">{t(Reaches[kind])}</p>
      <p className="studio-setting__hint m-0">
        {t(kind === "action" ? "plugins.reachActionNot" : "plugins.reachNot")}
      </p>
      {listed && listed._tag !== "action" && isSharedModule(listed.id) && (
        <ContentText content={listed} />
      )}
      {listed && !isSharedModule(listed.id) && (
        <StudioLeavingLink
          className="flex min-h-11 items-center text-sm underline sm:min-h-0"
          href={`${Listed}/${listed.id}`}
        >
          {t(kind === "preset" ? "plugins.settings" : "plugins.code")}
        </StudioLeavingLink>
      )}
    </section>
  );
}
