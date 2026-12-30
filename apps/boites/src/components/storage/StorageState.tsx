import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useSearch } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { placesAtom } from "../../lib/storage/places-atoms";
import { PlacesView } from "./PlacesView";

/** Where new files go now, once the server said so. */
export function StorageState() {
  const t = useWords();
  const failure = useFailure();
  const { google } = useSearch({ strict: false });
  return (
    <div className="flex flex-col items-start gap-3">
      {google === "refused" ? (
        <Banner status="warning" title={t("storage.refused")} />
      ) : null}
      {AsyncResult.match(useAtomValue(placesAtom), {
        onInitial: () => <StudioContentLoading />,
        onFailure: ({ cause }) => (
          <Text size="sm">{failure(cause, wordsFor(t))}</Text>
        ),
        onSuccess: ({ value }) => <PlacesView places={value} />,
      })}
    </div>
  );
}
