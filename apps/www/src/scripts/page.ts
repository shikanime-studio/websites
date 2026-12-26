function find<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`The page has no ${selector}`);
  }
  return element;
}

const toast = find("[data-toast]");

let toastTimer: ReturnType<typeof setTimeout> | undefined;

function say(message: string) {
  toast.textContent = message;
  toast.toggleAttribute("data-on", true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.toggleAttribute("data-on", false);
  }, 1600);
}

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

const darkKey = find("[data-toggle-dark]");
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");

function isDark(): boolean {
  const theme = root.getAttribute("data-theme");
  return theme ? theme === "dark" : systemDark.matches;
}
function showDark() {
  darkKey.setAttribute("aria-pressed", String(isDark()));
}
darkKey.addEventListener("click", () => {
  const theme = isDark() ? "light" : "dark";
  root.setAttribute("data-theme", theme);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* A browser that keeps nothing still changes this page. */
  }
  showDark();
  say(theme === "dark" ? "Dark" : "Light");
});
systemDark.addEventListener("change", showDark);
showDark();

document.querySelectorAll<HTMLElement>("[data-copy]").forEach((key) => {
  key.addEventListener("click", async () => {
    const copy = key.getAttribute("data-copy") ?? "";
    try {
      await navigator.clipboard.writeText(copy);
      say(`Copied: ${copy}`);
    } catch {
      say(`Could not copy ${copy}`);
    }
  });
});
