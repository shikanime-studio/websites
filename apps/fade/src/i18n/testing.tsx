import type { Language } from "@shikanime-studio/design/i18n";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { catalogs } from "./messages";

const messages = messagesOf(catalogs);

/** What a hook gives to a reader of this language, for tests without a page. */
export function hookIn<A>(language: Language, hook: () => A): A {
  const given: A[] = [];
  const Reader = () => {
    given.push(hook());
    return null;
  };
  renderToStaticMarkup(
    <InternationalizationProvider locale={language} messages={messages}>
      <Reader />
    </InternationalizationProvider>,
  );
  return given[0]!;
}
