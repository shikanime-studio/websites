import { Slider as AstryxSlider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { typographyVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  value: { fontFamily: typographyVars["--font-family-code"] },
});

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
    // Across, a finger moves the slider. Up and down, it scrolls the panel.
    <div
      className="flex touch-pan-y flex-col gap-1"
      onDoubleClick={() => {
        if (onDoubleClick) {
          onDoubleClick();
        }
      }}
    >
      <div className="flex justify-between">
        <Text type="label" color="secondary">
          {label}
        </Text>
        <Text type="label" color="secondary" hasTabularNumbers xstyle={styles.value}>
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
