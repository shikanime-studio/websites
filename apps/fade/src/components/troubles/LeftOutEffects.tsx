import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { slowEffectsAtom } from "../../lib/effects/slow-effects";
import { PeoplePluginId } from "../../lib/people/people";
import { stoppedHereAtom } from "../../lib/plugins/off-atoms";
import { leftOutAtom, switchPluginAtom } from "../../lib/plugins/switch-atoms";

/** Tells when the photo is not shown with all that its edits ask for. */
export function LeftOutEffects() {
  const { off, isWithoutPeople, unknown } = useAtomValue(leftOutAtom);
  const stoppedHere = useAtomValue(stoppedHereAtom);
  const isStopped = ({ id }: { id: string }) => Object.hasOwn(stoppedHere, id);
  useSwitchedOff(
    off.filter((plugin) => !isStopped(plugin)),
    isWithoutPeople,
  );
  useStopped(off.filter(isStopped));
  useUnknown(unknown);
  return null;
}

type LeftOut = Parameters<ReturnType<typeof useModuleWords>["label"]>[0];

/** Writes names one after the other, as the language does. */
function useNames() {
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  return (names: readonly string[]) => list.format(names);
}

function useSwitchedOff(off: readonly LeftOut[], isWithoutPeople: boolean) {
  const t = useWords();
  const words = useModuleWords();
  const namesOf = useNames();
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
  useTrouble(
    names.length === 0
      ? undefined
      : {
          id: "effects-off",
          label: t("problem.effectsOff"),
          spot: "effects",
          what: t(isSlow ? "effects.slow" : "plugins.off", {
            names: namesOf(names),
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
}

/** Nobody can switch these on, so there is nothing to press. */
function useStopped(stopped: readonly LeftOut[]) {
  const t = useWords();
  const words = useModuleWords();
  const namesOf = useNames();
  useTrouble(
    stopped.length === 0
      ? undefined
      : {
          id: "effects-stopped",
          label: t("problem.effectsStopped"),
          spot: "effects",
          what: t("market.photoStopped", {
            names: namesOf(stopped.map(words.label)),
          }),
        },
  );
}

function useUnknown(unknown: readonly string[]) {
  const t = useWords();
  const namesOf = useNames();
  useTrouble(
    unknown.length === 0
      ? undefined
      : {
          id: "effects-unknown",
          label: t("problem.effectsUnknown"),
          spot: "effects",
          what: t("plugins.unknown", { names: namesOf(unknown) }),
          link: {
            href: `/modules?tags=${encodeURIComponent(JSON.stringify(["new"]))}`,
            label: t("plugins.look"),
          },
        },
  );
}
