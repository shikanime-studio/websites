import type { Memory } from "../../install/memory";
import { RegistryProvider } from "@effect/atom-react";
import { beforeEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { offerInstall } from "../../testings/install";
import { InstallChoice } from "./InstallChoice";
import { InstallInvitation } from "./InstallInvitation";

const place = "studio-install";
const cameBefore: Memory = { _tag: "Seen", on: "2020-01-01" };

const remember = (memory: Memory) => {
  localStorage.setItem(place, JSON.stringify(memory));
};

const open = () =>
  render(
    <RegistryProvider>
      <InstallInvitation app="Fade" />
      <InstallChoice app="Fade" />
    </RegistryProvider>,
  );

const card = page.getByRole("complementary", { name: "Install Fade" });
const install = card.getByRole("button", { name: "Install" });
const choice = page.getByRole("button", { name: "Install Fade" });

beforeEach(() => {
  localStorage.clear();
});

describe("the invitation to install the app", () => {
  it("only remembers the day of a first visit", async () => {
    offerInstall("accepted");
    await open();
    await expect.element(choice).toBeVisible();
    await expect.poll(() => localStorage.getItem(place)).toMatch(/"Seen"/);
    await expect.element(card).not.toBeInTheDocument();
  });

  it("asks in the window of the browser, and not in a bar of its own", async () => {
    remember(cameBefore);
    const { asked, event } = offerInstall("dismissed");
    expect(event.defaultPrevented).toBe(true);
    await open();
    await install.click();
    expect(asked.times).toBe(1);
    await expect.element(card).not.toBeInTheDocument();
    expect(localStorage.getItem(place)).toMatch(/"Settled"/);
  });

  it("does not come back after a no, and leaves the way in the settings", async () => {
    remember(cameBefore);
    offerInstall("accepted");
    const { unmount } = await open();
    await card.getByRole("button", { name: "No, thanks" }).click();
    await expect.element(card).not.toBeInTheDocument();
    await unmount();
    await open();
    await expect.element(choice).toBeVisible();
    await expect.element(card).not.toBeInTheDocument();
  });

  it("invites nobody where the browser has said nothing, and says where to look", async () => {
    remember(cameBefore);
    const { asked } = offerInstall("dismissed");
    await open();
    await choice.click();
    expect(asked.times).toBe(1);
    await expect.element(page.getByText(/Look in the menu/)).toBeVisible();
    await expect.element(card).not.toBeInTheDocument();
  });

  // Last, as an app that is installed stays so for as long as the page is open.
  it("has nothing left to say once the app is installed", async () => {
    remember(cameBefore);
    offerInstall("accepted");
    await open();
    await expect.element(card).toBeVisible();
    window.dispatchEvent(new Event("appinstalled"));
    await expect.element(card).not.toBeInTheDocument();
    await expect.element(choice).not.toBeInTheDocument();
    await expect.poll(() => localStorage.getItem(place)).toMatch(/"Settled"/);
  });
});
