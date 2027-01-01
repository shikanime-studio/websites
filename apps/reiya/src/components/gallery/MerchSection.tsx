import type { CardList } from "@shikanime-studio/reiya-sdk/contract";
import { useId } from "react";
import { GalleryColumns } from "./GalleryColumns";
import { OpenableCards } from "./OpenableCards";

/** Some merch under a title of its own. */
export function MerchSection({
  cards,
  title,
}: {
  cards: CardList;
  title: string;
}) {
  const id = useId();
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 className="studio-heading text-xl" id={id}>
        {title}
      </h2>
      <GalleryColumns>
        <OpenableCards cards={cards} />
      </GalleryColumns>
    </section>
  );
}
