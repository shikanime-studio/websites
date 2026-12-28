import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";

/** The address of the page, and a link that opens it. */
export function HandleField({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder: string;
  onChange: (handle: string) => void;
}) {
  const t = useWords();
  return (
    <>
      <TextInput
        description={t("profile.handleHint")}
        isRequired
        label={t("profile.handle")}
        onChange={onChange}
        placeholder={placeholder}
        value={value}
      />
      {value ? (
        <a
          className="text-accent -mt-3 block text-xs hover:underline"
          href={`/${value}`}
          rel="noopener noreferrer"
          target="_blank"
        >
          {t("profile.open")} →
        </a>
      ) : null}
    </>
  );
}
