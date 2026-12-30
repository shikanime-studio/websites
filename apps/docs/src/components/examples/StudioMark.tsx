import { StudioMark } from "@shikanime-studio/design";

export default function Example() {
  return (
    <div className="flex items-end gap-6">
      <StudioMark size={16} />
      <StudioMark size={32} />
      <StudioMark size={96} />
    </div>
  );
}
