import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { chooseVersionAtom, keptStateAtom } from "../../lib/kept/kept-atoms";

/** For a module that changed on two devices: nobody else knows which to keep. */
export function OtherVersion({ of, name }: { of: string; name: string }) {
  const t = useWords();
  const { choices } = useAtomValue(keptStateAtom);
  const choose = useAtomSet(chooseVersionAtom);
  if (!choices.has(of)) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="studio-setting__hint">
        {t("plugins.changedTwice", { name })} {t("plugins.changedTwiceWhy")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          label={t("plugins.takeOther", { name })}
          size="sm"
          variant="secondary"
          onClick={() => choose({ key: of, isTheirs: true })}
        />
        <Button
          label={t("plugins.keepThis", { name })}
          size="sm"
          variant="ghost"
          onClick={() => choose({ key: of, isTheirs: false })}
        />
      </div>
    </div>
  );
}
