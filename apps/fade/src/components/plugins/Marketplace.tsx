import type { Kind } from "../../lib/plugins/marketplace";
import { Link } from "@astryxdesign/core/Link";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { Search } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { Kinds, searchListed } from "../../lib/plugins/marketplace";
import { PluginCard } from "./PluginCard";
import { TriedOn } from "./TriedOn";

const HowToSend =
  "https://github.com/shikanime-studio/websites/tree/main/packages/effects#the-marketplace";

/** The plugins that others made, and that were looked at before. */
export function Marketplace({ workspace }: { workspace: string | undefined }) {
  const t = useWords();
  const language = useLanguage();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const asked = { query: query.trim(), kind };
  const found = searchListed(listedPlugins, asked, language);
  return (
    <div className="flex flex-col gap-4">
      <p className="studio-setting__hint max-w-2xl">
        {t("plugins.marketWhy")}{" "}
        <Link color="inherit" size="sm" hasUnderline href={HowToSend}>
          {t("plugins.send")}
        </Link>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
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
        </div>
        <SegmentedControl
          label={t("plugins.kinds")}
          value={kind}
          onChange={(value) =>
            setKind(Kinds.find((one) => one === value) ?? "all")
          }
        >
          {Kinds.map((one) => (
            <SegmentedControlItem
              key={one}
              label={t(`plugins.kind.${one}`)}
              value={one}
            />
          ))}
        </SegmentedControl>
      </div>
      <TriedOn />
      {found.length === 0 && (
        <p role="status">{t("plugins.notFound", { query })}</p>
      )}
      <ul
        aria-label={t("plugins.marketplace")}
        className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4 p-0"
      >
        {found.map((listed) => (
          <PluginCard key={listed.id} listed={listed} workspace={workspace} />
        ))}
      </ul>
    </div>
  );
}
