import type { FileItem } from "../../lib/photos/fs";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FileInput } from "lucide-react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { stepsFromFileAtom } from "../../lib/export/steps-from-file-atom";
import { pickTiff } from "../../lib/photos/fs";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";

/** Takes the steps out of a TIFF with layers, for the photo on screen. */
export function StepsFromFile() {
  const item = useAtomValue(selectedItemAtom);
  return item && <Taking key={item.id} item={item} />;
}

function Taking({ item }: { readonly item: FileItem }) {
  const t = useWords();
  const why = useWhy();
  const [taken, take] = useAtom(stepsFromFileAtom(item));
  const pick = () =>
    void Effect.runPromise(pickTiff).then((file) => {
      if (file) take(file);
    });
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        icon={<FileInput className="h-4 w-4" />}
        isLoading={taken.waiting}
        label={t("version.fromFile")}
        size="sm"
        variant="secondary"
        onClick={pick}
      />
      <div role="status" aria-label={t("version.fromFile")}>
        {!taken.waiting &&
          AsyncResult.match(taken, {
            onInitial: () => null,
            onFailure: ({ cause }) => (
              <Text type="supporting">{why(cause)}</Text>
            ),
            onSuccess: ({ value }) =>
              value && (
                <Text type="supporting">
                  {t(
                    value.madeFor === "this photo"
                      ? "version.fromFileDone"
                      : "version.fromFileOther",
                    { photo: value.photo },
                  )}
                </Text>
              ),
          })}
      </div>
    </div>
  );
}
