import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { leftOutAtom, switchPluginAtom } from "../../lib/plugins/plugin-atoms";

/** Says so when the photo is not shown with all that its edits ask for. */
export function OffNotice({ className }: { className?: string }) {
  const t = useWords();
  const words = useModuleWords();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  const { off, unknown } = useAtomValue(leftOutAtom);
  const switchPlugin = useAtomSet(switchPluginAtom);
  if (off.length === 0 && unknown.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex flex-col gap-2">
        {off.length > 0 && (
          <Banner
            status="info"
            title={t("plugins.off", {
              names: list.format(off.map(words.label)),
            })}
            endContent={
              <Button
                label={t("plugins.switchOn")}
                size="sm"
                variant="secondary"
                onClick={() => {
                  for (const { id } of off) switchPlugin({ id, isOn: true });
                }}
              />
            }
          />
        )}
        {unknown.length > 0 && (
          <Banner
            status="info"
            title={t("plugins.unknown", { names: list.format(unknown) })}
          />
        )}
      </div>
    </div>
  );
}
