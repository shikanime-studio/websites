import {
  StudioBlockLoading,
  StudioCardsLoading,
  StudioLoading,
  StudioRowsLoading,
  StudioTogether,
} from "@shikanime-studio/design";

const outlines = [
  <StudioLoading key="ring" label="Opening the photo" />,
  <StudioBlockLoading height={64} key="block" label="Loading the sortie" />,
  <StudioRowsLoading height={40} key="rows" label="Loading your files" />,
  <StudioCardsLoading
    className="grid grid-cols-3 gap-4"
    count={3}
    key="cards"
    label="Loading your projects"
    ratio="3 / 2"
  />,
];

export default function Example() {
  return (
    <div className="flex flex-col gap-6">
      {outlines.map((outline) => (
        <StudioTogether isRead={false} key={outline.key} waiting={outline}>
          {null}
        </StudioTogether>
      ))}
    </div>
  );
}
