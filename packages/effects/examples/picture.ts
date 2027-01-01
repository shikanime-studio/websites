import { d, PhotoEffect, Picture, Slider, std } from "fade";

/** How the picture goes over the photo: one of the names in `blends`. */
const blend = "texture";

const blends = {
  /** Only what is bright shows, such as dust, light leaks and snow. */
  lighten: (color: d.v3f, picture: d.v3f) => {
    "use gpu";
    return color.add(picture.mul(std.saturate(d.vec3f(1).sub(color))));
  },
  /** Only what is dark shows, such as ink, stains and old paper. */
  darken: (color: d.v3f, picture: d.v3f) => {
    "use gpu";
    return color.mul(picture);
  },
  /** What is brighter than gray lightens, and what is darker darkens. */
  texture: (color: d.v3f, picture: d.v3f) => {
    "use gpu";
    const tones = std.saturate(d.vec3f(1).sub(color));
    return color.mul(picture.mul(2).sub(1).mul(tones).add(1));
  },
  /** All of it, where it isn't clear, such as a frame. */
  cover: (_color: d.v3f, picture: d.v3f) => {
    "use gpu";
    return d.vec3f(picture);
  },
};
const over = blends[blend];

/** A picture over the photo, such as paper, dust or a light leak. */
export default PhotoEffect.make({
  id: "picture",
  label: "Picture",
  icon: "image",
  stage: "finish",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Size",
      default: 1,
      min: 1,
      max: 4,
      step: 0.01,
    }),
    turn: Slider.make({
      label: "Turn",
      default: 0,
      min: 0,
      max: 270,
      step: 90,
    }),
  },
  reach: 0,
  pictures: {
    picture: Picture.make({ id: "00000000000000000000000000000000" }),
  },
  pixel:
    ({ sliders, drawing, read, pictures }) =>
    (at) => {
      "use gpu";
      const angle = std.radians(sliders.turn);
      const cos = std.cos(angle);
      const sin = std.sin(angle);
      const width = drawing.size.x;
      const height = drawing.size.y;
      // On its side it has to be larger to cover all of the photo.
      const side = std.min(width, height) / std.max(width, height);
      const closer = std.mix(1, side, sin * sin) / sliders.size;
      const middle = drawing.size.mul(0.5);
      const from = at.sub(middle).mul(closer);
      const turned = d.vec2f(
        from.x * cos + from.y * sin,
        from.y * cos - from.x * sin,
      );
      const picture = pictures.picture(middle.add(turned));
      const color = read(at);
      const drawn = over(color, picture.xyz);
      return std.mix(color, drawn, sliders.strength * picture.w);
    },
});
