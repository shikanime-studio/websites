import { counter, slideAfterKey, slides } from "../data/slides";

function find<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`The panel has no ${selector}`);
  }
  return element;
}

const sections = Array.from(
  document.querySelectorAll<HTMLElement>("[data-slide]"),
);
const rail = Array.from(document.querySelectorAll<HTMLElement>("[data-rail]"));
const previous = find<HTMLButtonElement>("[data-previous]");
const next = find<HTMLButtonElement>("[data-next]");
const toast = find("[data-toast]");

let current = 0;

function show(index: number) {
  current = index;
  find("[data-counter]").textContent = counter(index);
  find("[data-label]").textContent = slides[index]?.label ?? "";
  find("[data-progress]").style.width =
    `${((index + 1) / slides.length) * 100}%`;
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  rail.forEach((link, at) => {
    if (at === index) {
      link.setAttribute("aria-current", "true");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

/* The page's own `scroll-behavior` says whether this glides or jumps. */
function goTo(index: number) {
  sections[index]?.scrollIntoView({ block: "start" });
  show(index);
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

function say(message: string) {
  toast.textContent = message;
  toast.toggleAttribute("data-on", true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.toggleAttribute("data-on", false);
  }, 1600);
}

/* The slide on show is the one that crosses the middle of the window, however
   tall it is. */
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) {
        show(sections.indexOf(target as HTMLElement));
      }
    }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
for (const section of sections) {
  observer.observe(section);
}

previous.addEventListener("click", () => {
  goTo(current - 1);
});
next.addEventListener("click", () => {
  goTo(current + 1);
});

window.addEventListener("keydown", (event) => {
  const { key, target } = event;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }
  /* A space on a focused key presses that key. */
  if (key === " " && target instanceof Element && target.closest("a, button")) {
    return;
  }
  if (key === "g") {
    toggleGrid();
    return;
  }
  const index = slideAfterKey(key, current);
  /* On a small window a slide is taller than what shows: let it scroll. */
  const slide = sections[current];
  if (index === undefined || !slide || slide.offsetHeight > innerHeight + 1) {
    return;
  }
  event.preventDefault();
  goTo(index);
});

const gridKey = find("[data-toggle-grid]");

function toggleGrid() {
  const on = find("[data-grid]").toggleAttribute("data-on");
  gridKey.setAttribute("aria-pressed", String(on));
  say(on ? "Grid: on" : "Grid: off");
}
gridKey.addEventListener("click", toggleGrid);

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
  say(`Panel: ${theme}`);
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
