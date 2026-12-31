import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { slowEffectsAtom } from "../../lib/effects/slow-effects";
import { PeoplePluginId } from "../../lib/people/people";
import { stoppedHereAtom } from "../../lib/plugins/off-atoms";
import { leftOutAtom, switchPluginAtom } from "../../lib/plugins/switch-atoms";

/** Tells when the photo is not shown with all that its edits ask for. */
export function LeftOutEffects() {
  const t = useWords();
  const words = useModuleWords();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const { off: allOff, isWithoutPeople, unknown } = useAtomValue(leftOutAtom);
  const stoppedHere = useAtomValue(stoppedHereAtom);
  const isStopped = ({ id }: { id: string }) => Object.hasOwn(stoppedHere, id);
  const off = allOff.filter((plugin) => !isStopped(plugin));
  const stopped = allOff.filter(isStopped).map(words.label);
  const switchPlugin = useAtomSet(switchPluginAtom);
  const slow = useAtomValue(slowEffectsAtom);
  const names = [
    ...off.map(words.label),
    ...(isWithoutPeople ? [t("module.people")] : []),
  ];
  const isSlow =
    !isWithoutPeople &&
    off.length > 0 &&
    off.every(({ id }) => slow.includes(id));
  const switchOn = () => {
    for (const { id } of off) switchPlugin({ id, isOn: true });
    if (isWithoutPeople) switchPlugin({ id: PeoplePluginId, isOn: true });
  };

  useAttention(
    names.length === 0
      ? undefined
      : {
          id: "effects-off",
          what: t(isSlow ? "effects.slow" : "plugins.off", {
            names: list.format(names),
          }),
          actions: (
            <Button
              label={t("plugins.switchOn")}
              onClick={switchOn}
              size="sm"
              variant="secondary"
            />
          ),
        },
  );
  // Nobody can switch these on, so there is nothing to press.
  useAttention(
    stopped.length === 0
      ? undefined
      : {
          id: "effects-stopped",
          what: t("market.photoStopped", { names: list.format(stopped) }),
        },
  );
  useAttention(
    unknown.length === 0
      ? undefined
      : {
          id: "effects-unknown",
          what: t("plugins.unknown", { names: list.format(unknown) }),
          link: {
            href: `/modules?tags=${encodeURIComponent(JSON.stringify(["new"]))}`,
            label: t("plugins.look"),
          },
        },
  );
  return null;
}
