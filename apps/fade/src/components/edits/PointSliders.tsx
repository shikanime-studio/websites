import type { ParamSpec, RenderPlugin } from "@shikanime-studio/images";
import { Text } from "@astryxdesign/core/Text";
import { memo } from "react";
import { useModuleWords } from "../../i18n/module-words";
import { curvePointsIn, restOf, trackOf } from "../../lib/edits/grading-points";
import { trackGradient } from "../../lib/edits/track-gradient";
import { ParamSlider } from "./ParamSlider";
import { PointName } from "./PointName";

interface PointSliderProps {
  module: string;
  param: string;
  place: string | undefined;
  usual: number;
  name: string;
  spec: ParamSpec;
  value: number;
  rest: number;
  track: string | undefined;
}

/** How much one point does. As `ParamSlider`, it is drawn anew on its own. */
const PointSlider = memo(
  ({ place, usual, name, ...slider }: PointSliderProps) => (
    <ParamSlider
      {...slider}
      label={name}
      named={
        <PointName
          module={slider.module}
          point={{ param: slider.param, place, usual, others: [] }}
          name={name}
        >
          <Text type="label" color="secondary">
            {name}
          </Text>
        </PointName>
      }
      whyNot={undefined}
    />
  ),
);

interface PointSlidersProps {
  plugin: RenderPlugin;
  group: string;
  values: Readonly<Record<string, number>>;
  /** What someone called its points, by parameter. */
  names: Readonly<Record<string, string>>;
}

/** A slider for each point of a curve, in the order that they are on it. */
export function PointSliders({
  plugin,
  group,
  values,
  names,
}: PointSlidersProps) {
  const modules = useModuleWords();
  return curvePointsIn(plugin, group, values).map((point) => {
    const { param, place } = point;
    const track = trackOf(plugin, point, values);
    return (
      <PointSlider
        key={param}
        {...{ param, place }}
        module={plugin.id}
        usual={point.usual}
        name={names[param] ?? modules.param(plugin, param)}
        spec={plugin.params[param]!}
        value={values[param]!}
        rest={restOf(plugin, point, values)}
        track={track && trackGradient(track)}
      />
    );
  });
}
