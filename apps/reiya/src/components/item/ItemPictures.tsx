import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { StudioPicture } from "@shikanime-studio/design";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { CardPicture } from "../cards/CardPicture";
import { NoPicture } from "../cards/NoPicture";

/** One picture as large as it goes, and all of them small to choose from. */
export function ItemPictures({
  card: { images, title },
}: {
  card: Pick<Card, "images" | "title">;
}) {
  const [chosen, setChosen] = useState(0);
  const image = images[chosen] ?? images[0];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="bg-surface aspect-square w-full overflow-hidden">
        {image ? (
          <CardPicture
            image={image}
            number={images.indexOf(image) + 1}
            title={title}
          />
        ) : (
          <NoPicture className="h-full" title={title} />
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex flex-wrap gap-2">
          {images.map((each, index) => (
            <li key={each.src}>
              <SmallPicture
                image={each}
                isChosen={each === image}
                number={index + 1}
                onChoose={() => setChosen(index)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SmallPicture({
  image,
  isChosen,
  number,
  onChoose,
}: {
  image: Card["images"][number];
  isChosen: boolean;
  number: number;
  onChoose: () => void;
}) {
  const t = useWords();
  return (
    <button
      aria-label={t("item.picture", { number })}
      aria-pressed={isChosen}
      className={`block h-16 w-16 cursor-pointer border-2 ${
        isChosen ? "border-primary" : "border-transparent"
      }`}
      onClick={onChoose}
      type="button"
    >
      <StudioPicture
        alt=""
        className="h-full w-full object-cover"
        height={image.height}
        src={image.src}
        width={image.width}
      />
    </button>
  );
}
