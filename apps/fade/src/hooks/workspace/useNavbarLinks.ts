import type {
  StudioHeaderLink,
  StudioMorePage,
} from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { useModulesLink } from "../plugins/useModulesLink";
import { usePlaceLinks } from "./usePlaceLinks";

/** The pages in the header, in the order of work: Export comes last. */
export function useNavbarLinks(
  search: string,
  open?: string,
): (StudioHeaderLink | StudioMorePage)[] {
  const places = useAtomValue(placesAtom);
  const links = usePlaceLinks(open);
  const modules = useModulesLink(search);
  const isLast = (at: number) => places[at]?.id === "export";
  return [
    ...links.filter((_, at) => !isLast(at)),
    modules,
    ...links.filter((_, at) => isLast(at)),
  ];
}
