import {
  studioContact,
  studioDiscord,
  StudioLeavingButton,
} from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useId } from "react";

/** Where a page has it, for a link that leads there. */
export const CommunityId = "community";

/**
 * Where people talk with the studio and with each other. It says that everyone
 * reads what is written there, and where to write in private instead.
 */
export function Community() {
  const words = useStudioWords();
  const heading = useId();
  return (
    <section
      aria-labelledby={heading}
      className="studio-community"
      id={CommunityId}
    >
      <h2 className="studio-community__title" id={heading}>
        {words.community}
      </h2>
      <p className="studio-community__text">{words.communityPublic}</p>
      <StudioLeavingButton
        href={studioDiscord}
        label={words.communityOpen}
        variant="secondary"
        width="100%"
      />
      <p className="studio-community__text">
        {words.communityPrivate}{" "}
        <a href={`mailto:${studioContact}`}>{studioContact}</a>
      </p>
    </section>
  );
}
