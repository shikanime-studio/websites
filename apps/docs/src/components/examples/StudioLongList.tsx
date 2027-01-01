import { StudioLongList } from "@shikanime-studio/design/list";

const photos = Array.from({ length: 5000 }, (_, at) => `Photo ${at + 1}`);

export default function Example() {
  return (
    <div className="h-64 overflow-y-auto">
      <StudioLongList
        aria-label="Photos"
        className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4"
        items={photos}
        keyOf={(name) => name}
      >
        {(name, place) => (
          <li {...place} className="border-border border p-3 text-sm">
            {name}
          </li>
        )}
      </StudioLongList>
    </div>
  );
}
