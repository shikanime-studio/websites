import type { FileItem } from "../../lib/photos/fs";
import { MetadataList } from "@astryxdesign/core/MetadataList";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioOff } from "@shikanime-studio/design";
import { Tags } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { canWriteAtom, detailsAtom } from "../../lib/details/details-atoms";
import { detailFields } from "../../lib/details/fields";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { DetailRow } from "./DetailRow";

/** What a photo says about itself, each of which can be changed. */
export function DetailsSection({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const details = useAtomSuspense(detailsAtom(fileItem)).value;
  const canWrite = useAtomValue(canWriteAtom(fileItem));
  const off = {
    ...{ label: t("details.readOnly"), what: t("details.noFolder") },
    help: t("details.ownFolder"),
  };
  return (
    <CollapsibleSection
      title={t("metadata")}
      id="sidebarSectionCollapsedDetails"
      icon={Tags}
    >
      <StudioOff reason={canWrite ? undefined : off}>
        <MetadataList>
          {detailFields.map((field) => (
            <DetailRow
              // What is being typed is for the photo that it began with.
              key={`${fileItem.key} ${field.key}`}
              details={details}
              field={field}
            />
          ))}
        </MetadataList>
      </StudioOff>
    </CollapsibleSection>
  );
}
