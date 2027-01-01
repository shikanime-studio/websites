import type { ComponentProps } from "react";
import type { Flag, StarCount } from "../../lib/ratings/ratings";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { catalogs } from "../../i18n/messages";
import { Flags, StarCounts } from "../../lib/ratings/ratings";
import { RateButtons } from "./RateButtons";

const messages = messagesOf(catalogs);
const show = (props: ComponentProps<typeof RateButtons>) =>
  render(
    <InternationalizationProvider locale="en" messages={messages}>
      <RateButtons {...props} />
    </InternationalizationProvider>,
  );

const ratings = StarCounts.flatMap((stars) =>
  Flags.map((flag) => ({ stars, flag })),
);
const starsOf = (count: number) => `${count} star${count === 1 ? "" : "s"}`;

it.each(ratings)("shows $stars stars and $flag", async (rating) => {
  const screen = await show({ rating, onStars: vi.fn(), onFlag: vi.fn() });
  const pressed = screen.getByRole("button", { pressed: true }).elements();
  const expected = [
    ...(rating.stars > 0 ? [starsOf(rating.stars)] : []),
    ...(rating.flag === "picked" ? ["Pick"] : []),
    ...(rating.flag === "rejected" ? ["Reject"] : []),
  ];
  expect(pressed.map((one) => one.getAttribute("aria-label"))).toEqual(
    expected,
  );
});

it.each(ratings)(
  "says what was pressed on $stars and $flag",
  async (rating) => {
    const onStars = vi.fn<(stars: StarCount) => void>();
    const onFlag = vi.fn<(flag: Flag) => void>();
    const screen = await show({ rating, onStars, onFlag });
    const press = (name: string) =>
      screen.getByRole("button", { name, exact: true }).click();
    await press("3 stars");
    // A second press on the same stars takes them away.
    expect(onStars).toHaveBeenLastCalledWith(rating.stars === 3 ? 0 : 3);
    await press("Pick");
    expect(onFlag).toHaveBeenLastCalledWith("picked");
    await press("Reject");
    expect(onFlag).toHaveBeenLastCalledWith("rejected");
  },
);
