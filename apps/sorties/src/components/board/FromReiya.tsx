import { useConventionFromAddress } from "../../hooks/useConventionFromAddress";

/** Asks Reiya for the convention in the address, while the form is there. */
export function FromReiya({ slug }: { slug: string }) {
  useConventionFromAddress(slug);
  return null;
}
