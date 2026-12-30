import type { SortieRequest } from "../../lib/sortie/board";
import type { PublicProfile } from "../../lib/types";
import { useRequestFromAddress } from "../../hooks/useRequestFromAddress";

/** Puts what a link asks for, such as a photographer, in the new sortie. */
export function FromRequest({
  request,
  profile,
}: {
  request: SortieRequest;
  profile: PublicProfile | null;
}) {
  useRequestFromAddress(request, profile);
  return null;
}
