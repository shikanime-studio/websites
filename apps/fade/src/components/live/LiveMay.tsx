import type { Capability as Capabilities } from "@shikanime-studio/modules";
import type { LiveModule } from "../../lib/live/live-modules";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Capability } from "@shikanime-studio/modules";
import { useWords } from "../../i18n/messages";
import { mayIn } from "../../lib/live/capability-words";
import { allowLiveAtom } from "../../lib/live/live-acts";
import { allowanceAtom } from "../../lib/live/live-modules";
import { liveShownAtom } from "../../lib/live/live-shown";
import { LiveCode } from "./LiveCode";
import { LiveTools } from "./LiveTools";

/** What a module may do, to allow or take back, and its code to read. */
export function LiveMay({ live }: { live: LiveModule }) {
  const t = useWords();
  const { source, declaration } = live;
  const { id, needs } = declaration;
  return (
    <section className="border-border flex flex-col gap-2 border p-3">
      <h2 className="studio-label m-0">{t("live.may")}</h2>
      <p className="studio-setting__hint m-0">
        {t(needs.length === 0 ? "live.mayNothing" : "live.mayWhy")}
      </p>
      {needs.map((capability) => (
        <May key={Capability.keyOf(capability)} {...{ id, capability }} />
      ))}
      <LiveTools live={live} />
      <LiveCode source={source} />
    </section>
  );
}

function May({
  id,
  capability,
}: {
  id: string;
  capability: Capabilities.Capability;
}) {
  const t = useWords();
  const key = Capability.keyOf(capability);
  const always = useAtomValue(allowanceAtom)[id] ?? [];
  const now = useAtomValue(liveShownAtom(id)).answers.get(key);
  const allow = useAtomSet(allowLiveAtom(id));
  return (
    <Switch
      label={mayIn(t, capability)}
      onChange={(isAllowed) => allow({ capability, isAllowed })}
      value={
        now === "once" || always.some((one) => Capability.keyOf(one) === key)
      }
    />
  );
}
