import { StudioCells } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioCells
      cells={[
        { title: "Say what you plan", body: "A title is enough to begin." },
        { title: "Send the link", body: "Whoever has it can join." },
        { title: "Find a date", body: "Calendars show when all are free." },
      ]}
      isOrdered
    />
  );
}
