import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { Theme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { themeInCookie } from "@shikanime-studio/design/settings/theme";
import { studioTheme } from "@shikanime-studio/design/theme";
import { notFound } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";
import { examples } from "../../lib/examples";

const never = () => () => {};

/**
 * Not from `<html data-theme>`: `Theme` starts as the server wrote it, without
 * a choice, and takes that attribute away before React asks here.
 */
const chosenTheme = () => themeInCookie(document.cookie) ?? "system";

/** A link of an example shows what it looks like, and leads nowhere. */
const stay = (event: MouseEvent) => {
  if (event.target instanceof Element && event.target.closest("a")) {
    event.preventDefault();
  }
};

/** One example, with what an app has around it. */
export function ExampleStage({ name }: { name: string }) {
  const Example = examples.get(name);
  if (!Example) throw notFound();
  const mode = useSyncExternalStore(
    never,
    chosenTheme,
    () => "system" as const,
  );
  useEffect(() => {
    document.addEventListener("click", stay);
    return () => document.removeEventListener("click", stay);
  }, []);
  return (
    <InternationalizationProvider locale="en" messages={{}}>
      <Theme mode={mode} theme={studioTheme}>
        <ToastViewport>
          {/* eslint-disable-next-line react-hooks/static-components -- one of a fixed set */}
          <Example />
        </ToastViewport>
      </Theme>
    </InternationalizationProvider>
  );
}
