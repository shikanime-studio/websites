import type { ComponentProps } from "react";
import type { RatingChange } from "../../lib/ratings/ratings";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import { expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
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
  const screen = await show({ rating, onRate: vi.fn() });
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
    const onRate = vi.fn<(change: RatingChange) => void>();
    const screen = await show({ rating, onRate });
    // With a key, as the bubble of one button can lie over the next.
    const press = async (name: string) => {
      const button = screen.getByRole("button", { name, exact: true });
      await expect.element(button).toBeVisible();
      button.element().focus();
      await userEvent.keyboard("{Enter}");
    };
    // A second press on the same takes it away.
    await press("3 stars");
    expect(onRate).toHaveBeenLastCalledWith({
      stars: rating.stars === 3 ? 0 : 3,
    });
    await press("Pick");
    expect(onRate).toHaveBeenLastCalledWith({
      flag: rating.flag === "picked" ? "unmarked" : "picked",
    });
    await press("Reject");
    expect(onRate).toHaveBeenLastCalledWith({
      flag: rating.flag === "rejected" ? "unmarked" : "rejected",
    });
  },
);
