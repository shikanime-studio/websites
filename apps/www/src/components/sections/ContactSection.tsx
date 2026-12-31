import type { Language } from "@shikanime-studio/design/i18n/languages";
import { Theme } from "@astryxdesign/core/theme";
import { StudioKicker, StudioLeavingLink } from "@shikanime-studio/design";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import { useWords } from "../../i18n/messages";
import { Section } from "./Section";

const email = "contact@shikanime.studio";
const careers = "https://linkedin.com/company/shikanime-studio/jobs";

/** How to reach the studio, and what it owes everyone. */
export function ContactSection({ language }: { language: Language }) {
  const words = useWords();
  return (
    <Theme mode="dark" theme={studioTheme}>
      <Section className="contact studio-blueprint" id="contact">
        <StudioKicker>{words.contact}</StudioKicker>
        <h2 className="studio-display contact__title" id="contact-title">
          {words["contact.title"]}
          <span className="stop">{words["opening.stop"]}</span>
        </h2>
        <p className="contact__lede">{words["contact.lead"]}</p>
        <a className="contact__email" href={`mailto:${email}`}>
          {email}
        </a>
        <p className="contact__careers">
          {words["contact.careers"]}{" "}
          <StudioLeavingLink href={careers}>
            {words["contact.careersLink"]}
          </StudioLeavingLink>
        </p>
        <nav aria-label={words.legal} className="contact__legal">
          {legalPages.map((page) => (
            <RouterLink href={legalPath(page, language)} key={page}>
              {words[`legal.${page}`]}
            </RouterLink>
          ))}
        </nav>
      </Section>
    </Theme>
  );
}
