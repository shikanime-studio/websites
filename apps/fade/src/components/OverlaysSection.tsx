import type { Mask } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Blend, Circle, Eye, EyeOff, Layers, Trash2 } from "lucide-react";
import { GlobalLayerId } from "../lib/edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedLayerAtom,
} from "../lib/edits-atoms";
import { CollapsibleSection } from "./CollapsibleSection";
import { Slider } from "./Slider";

/** The stack as the photo sees it: the top overlay first. */
export function OverlaysSection() {
  const active = useAtomValue(activeEditsAtom);
  const selected = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);
  if (!active) return null;

  const stack = active.edits.draft;

  return (
    <CollapsibleSection
      title="Overlays"
      id="sidebarSectionCollapsedOverlays"
      icon={Layers}
      className="mt-8"
    >
      <div className="flex flex-col gap-4">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {[...stack].reverse().map((layer) => (
            <li key={layer.id} className="flex items-center gap-1">
              <Button
                className="min-w-0 flex-1 justify-start"
                label={layer.name}
                size="sm"
                variant={layer.id === selected.id ? "secondary" : "ghost"}
                aria-pressed={layer.id === selected.id}
                onClick={() => dispatch({ _tag: "selectLayer", id: layer.id })}
              />
              <IconButton
                icon={
                  layer.visible ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )
                }
                label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`}
                size="sm"
                variant="ghost"
                onClick={() =>
                  dispatch({
                    _tag: "patchLayer",
                    id: layer.id,
                    patch: { visible: !layer.visible },
                  })
                }
              />
              {layer.id !== GlobalLayerId && (
                <IconButton
                  icon={<Trash2 className="h-4 w-4" />}
                  label={`Remove ${layer.name}`}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    dispatch({ _tag: "removeLayer", id: layer.id })
                  }
                />
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Button
            icon={<Blend className="h-4 w-4" />}
            label="Add linear"
            size="sm"
            variant="secondary"
            onClick={() => dispatch({ _tag: "addLayer", kind: "linear" })}
          />
          <Button
            icon={<Circle className="h-4 w-4" />}
            label="Add radial"
            size="sm"
            variant="secondary"
            onClick={() => dispatch({ _tag: "addLayer", kind: "radial" })}
          />
        </div>
        <Slider
          label="Opacity"
          value={selected.opacity}
          min={0}
          max={1}
          step={0.01}
          onChange={(opacity) =>
            dispatch({
              _tag: "patchLayer",
              id: selected.id,
              patch: { opacity },
            })
          }
        />
        <MaskControls
          mask={selected.mask}
          onChange={(mask) =>
            dispatch({ _tag: "patchLayer", id: selected.id, patch: { mask } })
          }
        />
      </div>
    </CollapsibleSection>
  );
}

function MaskControls({
  mask,
  onChange,
}: {
  mask: Mask;
  onChange: (mask: Mask) => void;
}) {
  if (mask.kind === "all") return null;
  const unit = { min: 0, max: 1, step: 0.01 };

  return (
    <>
      {mask.kind === "linear" ? (
        <>
          <Slider
            label="Angle"
            min={-180}
            max={180}
            step={1}
            value={mask.angle}
            onChange={(angle) => onChange({ ...mask, angle })}
          />
          <Slider
            {...unit}
            label="Position"
            value={mask.position}
            onChange={(position) => onChange({ ...mask, position })}
          />
        </>
      ) : (
        <>
          <Slider
            {...unit}
            label="Center X"
            value={mask.x}
            onChange={(x) => onChange({ ...mask, x })}
          />
          <Slider
            {...unit}
            label="Center Y"
            value={mask.y}
            onChange={(y) => onChange({ ...mask, y })}
          />
          <Slider
            {...unit}
            label="Size"
            value={mask.size}
            onChange={(size) => onChange({ ...mask, size })}
          />
        </>
      )}
      <Slider
        {...unit}
        label="Softness"
        value={mask.softness}
        onChange={(softness) => onChange({ ...mask, softness })}
      />
      <Switch
        label="Invert mask"
        value={mask.inverted}
        onChange={(inverted) => onChange({ ...mask, inverted })}
      />
    </>
  );
}
