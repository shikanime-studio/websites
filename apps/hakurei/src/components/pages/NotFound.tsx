import { PageId } from "@shikanime-studio/design";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { useWords } from "../../i18n/messages";
import { hakurei } from "../../lib/addresses";
import { Beam } from "../navigation/Beam";

/** What stands at an address that has no page. */
export function NotFound() {
  const words = useWords();
  const language = usePageLanguage(hakurei);
  return (
    <>
      <title>{words["lost.title"]}</title>
      <meta content={words.description} name="description" />
      <Beam />
      <main id={PageId} className="lost">
        <h1>{words["lost.title"]}</h1>
        <p>{words["lost.text"]}</p>
        <RouterLink className="key key--paper" href={pathIn(language, "/")}>
          {words["lost.home"]}
        </RouterLink>
      </main>
    </>
  );
}
