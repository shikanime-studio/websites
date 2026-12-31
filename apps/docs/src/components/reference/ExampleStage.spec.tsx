import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ExampleStage } from "./ExampleStage";

const root = document.documentElement;

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

afterEach(() => {
  document.cookie = "studio-theme=; Path=/; Max-Age=0";
  root.removeAttribute("data-theme");
});

it.each(["light", "dark"])(
  "keeps the %s theme that was chosen when React takes up the page",
  async (theme) => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<ExampleStage name="StudioPanel" />);
    // As the head of the page does before the first paint.
    document.cookie = `studio-theme=${theme}; Path=/`;
    root.setAttribute("data-theme", theme);

    const page = await act(() =>
      hydrateRoot(container, <ExampleStage name="StudioPanel" />),
    );
    expect(root.getAttribute("data-theme")).toBe(theme);
    act(() => page.unmount());
  },
);
