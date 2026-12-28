import type { ListedEffect } from "@shikanime-studio/effects/listed";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { listedEffects } from "@shikanime-studio/effects/listed";
import { Check, Plus, Search } from "lucide-react";
import { useId, useState } from "react";
import { useWords } from "../../i18n/messages";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { aboutIn, searchListed } from "../../lib/plugins/marketplace";
import { EffectState } from "./EffectState";

const HowToSend =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects#the-marketplace";

/** The plugins that others made, and that were looked at before. */
export function Marketplace() {
  const t = useWords();
  const language = useLanguage();
  const [query, setQuery] = useState("");
  const found = searchListed(listedEffects, query.trim(), language);
  return (
    <div className="flex flex-col gap-4">
      <p className="studio-setting__hint">
        {t("plugins.marketWhy")}{" "}
        <Link color="inherit" size="sm" hasUnderline href={HowToSend}>
          {t("plugins.send")}
        </Link>
      </p>
      <TextInput
        hasClear
        isLabelHidden
        label={t("plugins.search")}
        onChange={setQuery}
        placeholder={t("plugins.search")}
        startIcon={Search}
        value={query}
        width="100%"
      />
      {found.length === 0 && (
        <p role="status">{t("plugins.notFound", { query })}</p>
      )}
      <ul
        aria-label={t("plugins.marketplace")}
        className="divide-border m-0 list-none divide-y p-0"
      >
        {found.map((listed) => (
          <ListedPlugin key={listed.id} listed={listed} />
        ))}
      </ul>
    </div>
  );
}

function ListedPlugin({ listed }: { listed: ListedEffect }) {
  const t = useWords();
  const heading = useId();
  const { name, author } = listed;
  const about = aboutIn(listed, useLanguage());
  const dispatch = useAtomSet(effectActionAtom);
  const own = useAtomValue(ownEffectsAtom).find(
    ({ origin }) => origin?.id === listed.id,
  );
  return (
    <li aria-labelledby={heading} className="flex flex-col gap-2 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 id={heading} className="m-0 text-base font-medium">
            {name}
          </h3>
          <p className="m-0 mt-1 text-sm">{about}</p>
          <p className="studio-setting__hint">{t("plugins.by", { author })}</p>
        </div>
        <Button
          icon={
            own ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />
          }
          isDisabled={own !== undefined}
          label={own ? t("plugins.isAdded") : t("plugins.add", { name })}
          size="sm"
          variant="secondary"
          onClick={() => dispatch({ _tag: "install", listed })}
        />
      </div>
      {own && <EffectState effect={own} />}
    </li>
  );
}
