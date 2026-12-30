import { StudioEditableText } from "@shikanime-studio/design";
import { useState } from "react";

export default function Example() {
  const [name, setName] = useState("Autumn in Kyoto");
  const [isEditing, setIsEditing] = useState(false);
  return (
    <div className="max-w-60">
      <StudioEditableText
        label="Name"
        value={name}
        isEditing={isEditing}
        onEditingChange={setIsEditing}
        onKeep={(typed) => setName(typed.trim() || name)}
      />
    </div>
  );
}
