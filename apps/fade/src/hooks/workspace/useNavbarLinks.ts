import type {
  StudioHeaderLink,
  StudioMorePage,
} from "@shikanime-studio/design";
import { useModulesLink } from "../plugins/useModulesLink";
import { usePhotosLink } from "./usePhotosLink";

/** The pages in the header: the photos, and what there is to add to Fade. */
export const useNavbarLinks = (
  search: string,
  place?: string,
): (StudioHeaderLink | StudioMorePage)[] => [
  usePhotosLink(place),
  useModulesLink(search),
];
