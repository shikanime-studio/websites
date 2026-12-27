/* The section on show is the one that crosses the middle of the window. */
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      const link = document.querySelector(`[data-section-link="${target.id}"]`);
      if (isIntersecting) {
        link?.setAttribute("aria-current", "true");
      } else {
        link?.removeAttribute("aria-current");
      }
    }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
document.querySelectorAll("[data-section]").forEach((section) => {
  observer.observe(section);
});
