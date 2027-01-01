import type { Category } from "@shikanime-studio/reiya-sdk/contract";
import type { Kind } from "../../lib/kinds";
import { StudioTabs } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { kindAtoms } from "../../lib/kind-atoms";
import { KINDS } from "../../lib/kinds";
import { Gallery } from "../gallery/Gallery";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { MerchShelf } from "./MerchShelf";

/** All that Reiya holds, one kind at a time. */
export function ExploreTabs({
  categories,
  kind = "merchs",
  onKind,
}: {
  categories: readonly (typeof Category)["Type"][];
  kind?: Kind | undefined;
  onKind: (kind: Kind | null) => void;
}) {
  const t = useWords();
  return (
    <StudioTabs
      defaultTab="merchs"
      onSelect={(next) => onKind(next === "merchs" ? null : next)}
      selected={kind}
      tabs={KINDS.map((value) => ({
        value,
        label: t(`kind.${value}`),
        content:
          value === "merchs" ? (
            <MerchShelf categories={categories} />
          ) : (
            <GalleryColumns>
              <Gallery atom={kindAtoms[value]} />
            </GalleryColumns>
          ),
      }))}
    />
  );
}
