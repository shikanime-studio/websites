import { useState } from "react";

/** Copies the whole address of a page of this site, and says so for a while. */
export function useCopy(path: string): {
  full: string;
  copied: boolean;
  copy: () => Promise<void>;
} {
  const [copied, setCopied] = useState(false);
  const full = `${window.location.origin}${path}`;
  return {
    full,
    copied,
    copy: async () => {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(setCopied, 2000, false);
    },
  };
}
