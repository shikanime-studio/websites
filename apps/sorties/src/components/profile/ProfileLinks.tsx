import type { ProfileDraft } from "../../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { LinkFields } from "./LinkFields";

const MOST_LINKS = 8;

/** The links of the page, in the order they are shown. */
export function ProfileLinks({
  links,
  onChange,
}: {
  links: ProfileDraft["links"];
  onChange: (links: ProfileDraft["links"]) => void;
}) {
  const t = useWords();
  return (
    <>
      <p className="studio-label">{t("profile.links")}</p>
      <div className="mt-3 flex flex-col gap-3">
        {links.map((link, index) => (
          <LinkFields
            key={index}
            onChange={(changed) => {
              onChange(
                links.map((other, at) => (at === index ? changed : other)),
              );
            }}
            onRemove={() => {
              onChange(links.filter((_, at) => at !== index));
            }}
            value={link}
          />
        ))}
        {links.length < MOST_LINKS ? (
          <Button
            label={t("profile.addLink")}
            onClick={() => {
              onChange([...links, { label: "", url: "" }]);
            }}
            size="sm"
            variant="secondary"
          />
        ) : null}
      </div>
    </>
  );
}
