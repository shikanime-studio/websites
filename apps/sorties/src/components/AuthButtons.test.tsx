import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConnectCalendarButton, StudioSignInButton } from "./AuthButtons";

/**
 * The two gestures are easy to collapse into one by accident — a refactor that
 * "just reuses the button" would break the identity model. These tests pin the
 * words a person sees, which is the only place the distinction is visible.
 */

describe("the studio sign-in button", () => {
  it("asks for the studio account, never a Google one", () => {
    render(<StudioSignInButton />);
    expect(
      screen.getByRole("button", { name: /Continue with Shikanime Studio/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Google/)).not.toBeInTheDocument();
  });

  it("takes a label for a page-specific verb", () => {
    render(<StudioSignInButton label="Sign in to join" />);
    expect(
      screen.getByRole("button", { name: "Sign in to join" }),
    ).toBeInTheDocument();
  });
});

describe("the connect-calendar button", () => {
  it("names the product it is asking for", () => {
    render(<ConnectCalendarButton callbackURL="/s/abc" />);
    expect(
      screen.getByRole("button", { name: /Connect Google Calendar/ }),
    ).toBeInTheDocument();
  });

  it("does not claim to sign anyone in", () => {
    render(<ConnectCalendarButton callbackURL="/s/abc" />);
    expect(screen.queryByText(/Sign in/i)).not.toBeInTheDocument();
  });

  it("carries a callback so the grant returns to the sortie", () => {
    const onError = vi.fn();
    render(
      <ConnectCalendarButton callbackURL="/s/abc" onError={onError} />,
    );
    // The callback is a prop, not copy: it must never be rendered as text.
    expect(screen.queryByText("/s/abc")).not.toBeInTheDocument();
    expect(onError).not.toHaveBeenCalled();
  });
});
