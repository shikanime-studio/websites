import type { Language } from "@shikanime-studio/design/i18n";
import type { ReactNode } from "react";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import { renderHook } from "@testing-library/react";
import { catalogs } from "./messages";

const messages = messagesOf(catalogs);

/** What a hook gives to a reader of this language, for tests. */
export function hookIn<A>(language: Language, hook: () => A): A {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <InternationalizationProvider locale={language} messages={messages}>
      {children}
    </InternationalizationProvider>
  );
  return renderHook(hook, { wrapper }).result.current;
}
