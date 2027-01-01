import type { AddingImages } from "../../hooks/ask/useAddingImages";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton, useFilePicker } from "@shikanime-studio/design";
import { ImagePlus, MessageSquarePlus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { chatAtom, isWorkingAtom, newChatAtom } from "../../lib/ask/ask-atoms";

interface ComposerKeysProps {
  images: AddingImages;
  /** Whether there is nobody to ask yet. */
  isOff: boolean;
}

/** What there is beside the words: images, and beginning anew. */
export function ComposerKeys(props: ComposerKeysProps) {
  return (
    <>
      <AddKey {...props} />
      <NewChatKey />
    </>
  );
}

function AddKey({ images, isOff }: ComposerKeysProps) {
  const t = useWords();
  const { canSee, adding, addFiles } = images;
  const label = t("ask.addImages");
  const { field, pick } = useFilePicker({
    ...{ label, accept: "image/*", onPick: addFiles },
  });
  return (
    <>
      {field}
      <StudioIconButton
        icon={<ImagePlus aria-hidden className="h-4.5 w-4.5" />}
        isDisabled={!canSee || isOff}
        isLoading={adding.waiting}
        label={label}
        onClick={pick}
        size="sm"
        tooltip={canSee || isOff ? label : t("ask.cantSee")}
        variant="ghost"
      />
    </>
  );
}

function NewChatKey() {
  const t = useWords();
  const isEmpty = useAtomValue(chatAtom).length === 0;
  const isWorking = useAtomValue(isWorkingAtom);
  const begin = useAtomSet(newChatAtom);
  return (
    <StudioIconButton
      icon={<MessageSquarePlus aria-hidden className="h-4.5 w-4.5" />}
      isDisabled={isEmpty || isWorking}
      label={t("ask.new")}
      onClick={() => begin()}
      size="sm"
      variant="ghost"
    />
  );
}
