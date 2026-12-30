import type { Place } from "./places";
import { AllPhotos } from "../../components/workspace/AllPhotos";
import { edit, exporting, library } from "./places";

/** The places that Fade comes with, and what is in their middle. */
export const ownPlaces: readonly Place[] = [
  { ...library, Middle: AllPhotos },
  edit,
  exporting,
];
