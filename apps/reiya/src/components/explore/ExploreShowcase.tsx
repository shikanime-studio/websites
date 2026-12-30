import { StudioTabs } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { showcasesAtom } from "../../rpc/client";
import { Gallery } from "../gallery/Gallery";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { ShowcaseCard } from "../gallery/ShowcaseCard";
import { FilterBar, FilterButton } from "./FilterBar";

const CHOICES = ["category", "licenses", "service", "price"] as const;

const FILTERS = [
  "sale",
  "random",
  "latest",
  "ai",
  "gamemakers",
  "verified",
  "basePrice",
  "availability",
] as const;

/** What artists show of their work, to look through. */
export function ExploreShowcase() {
  const t = useWords();
  return (
    <StudioTabs
      defaultTab="findings"
      tabs={[
        { value: "artists", label: t("explore.artists"), content: null },
        {
          value: "findings",
          label: t("explore.findings"),
          content: <Findings />,
        },
      ]}
    />
  );
}

function Findings() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-6">
      <FilterBar>
        {CHOICES.map((choice) => (
          <FilterButton
            key={choice}
            label={t(`filter.${choice}`)}
            hasDropdown
          />
        ))}
        {FILTERS.map((filter) => (
          <FilterButton key={filter} label={t(`filter.${filter}`)} />
        ))}
      </FilterBar>

      <GalleryColumns>
        <Gallery
          atom={showcasesAtom}
          none={{
            title: t("gallery.noShowcases"),
            description: t("gallery.noShowcasesHint"),
          }}
          Show={ShowcaseCard}
        />
      </GalleryColumns>
    </div>
  );
}
