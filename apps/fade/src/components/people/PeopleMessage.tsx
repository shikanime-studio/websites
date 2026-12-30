import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import { Lacking } from "../compatibility/Lacking";

/** What is known of the people in the photo, or why none can be found here. */
export function PeopleMessage({
  id,
  message,
}: {
  id?: string | undefined;
  message: string;
}) {
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  if (isOn && hasNoGpu) {
    return <Lacking feature="edits" id={id} what={message} />;
  }
  return (
    <Text id={id} role="status" type="supporting">
      {message}
    </Text>
  );
}
