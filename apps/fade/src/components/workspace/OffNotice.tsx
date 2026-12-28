import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { slowEffectsAtom } from "../../lib/effects/slow-effects";
import { PeoplePluginId } from "../../lib/people/people";
import { leftOutAtom, switchPluginAtom } from "../../lib/plugins/switch-atoms";

/** Says so when the photo is not shown with all that its edits ask for. */
export function OffNotice({ className }: { className?: string }) {
  const t = useWords();
  const words = useModuleWords();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const { off, isWithoutPeople, unknown } = useAtomValue(leftOutAtom);
  const switchPlugin = useAtomSet(switchPluginAtom);
  const names = [
    ...off.map(words.label),
    ...(isWithoutPeople ? [t("module.people")] : []),
  ];
  const slow = useAtomValue(slowEffectsAtom);
  const isSlow =
    !isWithoutPeople &&
    off.length > 0 &&
    off.every(({ id }) => slow.includes(id));
  if (names.length === 0 && unknown.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex flex-col gap-2">
        {names.length > 0 && (
          <Banner
            status="info"
            title={t(isSlow ? "effects.slow" : "plugins.off", {
              names: list.format(names),
            })}
            endContent={
              <Button
                label={t("plugins.switchOn")}
                size="sm"
                variant="secondary"
                onClick={() => {
                  for (const { id } of off) switchPlugin({ id, isOn: true });
                  if (isWithoutPeople) {
                    switchPlugin({ id: PeoplePluginId, isOn: true });
                  }
                }}
              />
            }
          />
        )}
        {unknown.length > 0 && (
          <Banner
            status="info"
            title={t("plugins.unknown", { names: list.format(unknown) })}
            endContent={
              <Button
                href="/plugins?show=marketplace"
                label={t("plugins.look")}
                size="sm"
                variant="secondary"
              />
            }
          />
        )}
      </div>
    </div>
  );
}
