import { Slider as AstryxSlider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onDoubleClick,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  onDoubleClick?: () => void;
}) {
  return (
    <div
      className="flex flex-col gap-1"
      onDoubleClick={() => {
        if (onDoubleClick) {
          onDoubleClick();
        }
      }}
    >
      <div className="flex justify-between">
        <Text type="label" className="opacity-70">
          {label}
        </Text>
        <Text type="label" className="font-mono tabular-nums opacity-70">
          {value.toFixed(2)}
        </Text>
      </div>
      <AstryxSlider
        label={label}
        isLabelHidden
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        valueDisplay="none"
      />
    </div>
  );
}
