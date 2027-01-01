import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { placeOf } from "../../lib/places";

/**
 * Where an assistant gets its answer. Its name alone would not do: any program
 * on the device can show the page of an assistant that runs there.
 */
export function ConsentBack({ address }: { address: string }) {
  const t = useWords();
  const place = placeOf(address);
  return (
    <Text size="sm" color="secondary">
      {place === "here"
        ? t("consent.backHere")
        : t("consent.back", { place: place ?? address })}
    </Text>
  );
}
