import type { SearchSource } from "@astryxdesign/core/Typeahead";
import { Tokenizer } from "@astryxdesign/core/Tokenizer";
import {
  CharactersSchema,
  MostOnShoot,
} from "@shikanime-studio/fade-sdk/shoot";
import { Option, Schema } from "effect";
import { useWords } from "../../i18n/messages";

/** They are written, as there is no list to choose from yet. */
const nobody: SearchSource = { search: () => [], bootstrap: () => [] };

const readCharacters = Schema.decodeUnknownOption(CharactersSchema);

/** The characters of a shoot, each kept with Enter. */
export function CharacterField({
  characters,
  isDisabled,
  onChange,
}: {
  readonly characters: readonly string[];
  readonly isDisabled: boolean;
  readonly onChange: (characters: readonly string[]) => void;
}) {
  const t = useWords();
  return (
    <Tokenizer
      debounceMs={0}
      hasCreate
      isDisabled={isDisabled}
      label={t("shoot.characters")}
      maxEntries={MostOnShoot}
      onChange={(items) => {
        const names = readCharacters([
          ...new Set(items.map(({ label }) => label.trim())),
        ]);
        if (Option.isSome(names)) onChange(names.value);
      }}
      placeholder={t("shoot.addCharacter")}
      searchSource={nobody}
      value={characters.map((name) => ({ id: name, label: name }))}
      width="100%"
    />
  );
}
