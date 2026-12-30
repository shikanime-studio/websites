import type { Kind } from "../../lib/kinds";
import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { kindAtoms } from "../../lib/kind-atoms";
import { Gallery } from "../gallery/Gallery";
import { GalleryColumns } from "../gallery/GalleryColumns";

/** Everything of one kind, in place of the first few on Explore. */
export function AllOfKind({ kind }: { kind: Kind }) {
  const t = useWords();
  const title = t(`kind.${kind}`);
  return (
    <>
      <StudioPath
        current={title}
        levels={[{ href: "/explore", label: t("nav.explore") }]}
      />
      <PageShell>
        <StudioPageHeader title={title} />
        <GalleryColumns>
          <Gallery atom={kindAtoms[kind]} key={kind} />
        </GalleryColumns>
      </PageShell>
    </>
  );
}
