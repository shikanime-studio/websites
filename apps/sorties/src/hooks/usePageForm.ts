import type { PageForm } from "../lib/sortie/page-search";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { readPageSearch } from "../lib/sortie/page-search";

/** The form that is open on the page of a sortie, and opening another one. */
export function usePageForm() {
  const [shown, show] = useWindowInAddress("open");
  return {
    form: readPageSearch({ open: shown }).open ?? null,
    open: (form: PageForm | null) => {
      show(form);
    },
    /** Other days to look in: the week that was shown may not be in them. */
    leaveWeek: (form: PageForm | null) => {
      show(form, { week: undefined });
    },
  };
}
