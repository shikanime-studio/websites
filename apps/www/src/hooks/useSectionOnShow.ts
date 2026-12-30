import { useEffect, useState } from "react";

/** The id of the section that crosses the middle of the window, if any does. */
export function useSectionOnShow(): string | undefined {
  const [onShow, setOnShow] = useState<string>();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          setOnShow((before) => {
            if (isIntersecting) return target.id;
            return before === target.id ? undefined : before;
          });
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-section]").forEach((section) => {
      observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  return onShow;
}
