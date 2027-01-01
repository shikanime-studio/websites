import { useDetails } from "../../hooks/library/useDetails";
import { ToolSheet } from "../workspace/ToolSheet";

/** What a phone shows of the photo and its project, once someone asks. */
export function LibraryDetails() {
  const { isOpen } = useDetails();
  return isOpen ? <ToolSheet workspace="library" /> : null;
}
