import type { SortieRole } from "../../schema";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus, X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { isSortieRole, SORTIE_ROLES } from "../../lib/cast";

export interface CastDraft {
  id: string;
  role: SortieRole;
  name: string;
}

/** A group shoot has several people, and most of them never made an account. */
export function CastEditor({
  value,
  onChange,
}: {
  value: CastDraft[];
  onChange: (next: CastDraft[]) => void;
}) {
  const t = useWords();
  function update(index: number, patch: Partial<CastDraft>) {
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className="flex flex-col gap-2.5">
      {value.map((row, index) => (
        <div className="flex items-end gap-2" key={row.id}>
          <div className="w-[150px] shrink-0">
            <Selector
              label={t("cast.role")}
              onChange={(role) => {
                if (isSortieRole(role)) update(index, { role });
              }}
              options={SORTIE_ROLES.map((role) => ({
                label: t(`role.${role}`),
                value: role,
              }))}
              size="sm"
              value={row.role}
            />
          </div>
          <div className="min-w-0 flex-1">
            <TextInput
              label={t("cast.name")}
              onChange={(name) => {
                update(index, { name });
              }}
              placeholder={t("cast.namePlaceholder")}
              size="sm"
              value={row.name}
            />
          </div>
          <StudioIconButton
            icon={<X size={20} />}
            label={t("cast.removePerson")}
            onClick={() => {
              onChange(value.filter((_, i) => i !== index));
            }}
            size="sm"
            variant="ghost"
          />
        </div>
      ))}
      {value.length < 12 ? (
        <div>
          <Button
            icon={<Plus size={20} />}
            label={t("cast.add")}
            onClick={() => {
              onChange([
                ...value,
                {
                  id: crypto.randomUUID(),
                  role: "cosplayer",
                  name: "",
                },
              ]);
            }}
            size="sm"
            variant="ghost"
          />
        </div>
      ) : null}
    </div>
  );
}
