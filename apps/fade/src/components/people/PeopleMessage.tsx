import { Text } from "@astryxdesign/core/Text";

/** What is known of the people in the photo, or why none can be found here. */
export function PeopleMessage({
  id,
  message,
}: {
  id?: string | undefined;
  message: string;
}) {
  return (
    <Text id={id} role="status" type="supporting">
      {message}
    </Text>
  );
}
