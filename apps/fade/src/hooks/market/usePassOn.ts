import type { CopyState } from "@shikanime-studio/foundation/use-copy";
import { useShareSheet } from "@shikanime-studio/design";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { useRouter } from "@tanstack/react-router";

interface PassOn {
  /** Through the phone's own sheet, or with a copy of the link. */
  readonly by: "copy" | "sheet";
  readonly state: CopyState;
  readonly passOn: () => Promise<void>;
}

/** Gives someone the address of a module. */
export function usePassOn({
  module,
  name,
}: {
  module: string;
  name: string;
}): PassOn {
  const router = useRouter();
  const share = useShareSheet();
  const { state, copy } = useCopy();
  return {
    ...{ by: share ? "sheet" : "copy", state },
    passOn: async () => {
      const { href } = router.buildLocation({
        to: "/modules/$module",
        params: { module },
      });
      const { href: url } = new URL(href, window.location.origin);
      await (share ? share({ title: name, url }) : copy(url));
    },
  };
}
