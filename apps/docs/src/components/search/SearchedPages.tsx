import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { GuideIcon, ListIcon } from "@shikanime-studio/design";
import { page } from "@shikanime-studio/foundation/pointing";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { placesToFind } from "../../lib/search/places";
import { partKey, textsAtom } from "../../lib/search/texts-atoms";

const places = placesToFind();

/** Every page, and every part of one. */
export function SearchedPages({ children }: SearchedProps) {
  const navigate = useNavigate();
  const texts = getOrElse(useAtomValue(textsAtom), () => undefined);
  return children(
    places.map(({ address, detail, file, heading, kind, label, section }) => {
      const isPart = kind === "part";
      const href = isPart ? `${address}#${heading ?? ""}` : address;
      return {
        ...{ id: href, label, detail },
        group: isPart ? "Parts of pages" : "Pages",
        icon: isPart ? <ListIcon /> : <GuideIcon />,
        text: texts?.get(partKey(file, heading)),
        isSearchedOnly: kind !== "section",
        where: [
          ...(heading === undefined
            ? []
            : [{ by: "id", id: heading, on: address }]),
          // Its place in the list, or its section in the bar.
          page(address),
          page(section),
        ],
        run: () => void navigate({ href }),
      };
    }),
  );
}
