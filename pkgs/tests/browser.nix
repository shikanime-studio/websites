{ lib, testers }:

# The browser tests of one app, in a small NixOS of its own. It is a container,
# so it needs no virtualization, only a Nix that may hand out user IDs: see
# "Tests" in `apps/docs/docs/contributing/rules.md`.
{
  # The app, as its folder in `apps` is called.
  app ? name,
  # Other apps that its tests start.
  beside ? [ ],
  browsers ? { },
  name,
  playwrightFlags ? [ ],
  # What is done in the folder of the app before the tests.
  prepare ? "true",
  # Whether the app reads the sources of every workspace.
  whole ? false,
}:

testers.runNixOSTest (
  { config, ... }:
  let
    # For the machine, which runs Linux also where the test is started on macOS.
    linux = config.node.pkgs;
    workspace = linux.callPackage ./workspace.nix { } {
      inherit whole;
      names = map (name: "@shikanime-studio/${name}") ([ app ] ++ beside);
    };
    run = linux.writeShellApplication {
      name = "run-tests";
      runtimeInputs = [ linux.playwright-test ];
      text = ''
        cp --recursive --no-preserve=mode ${workspace.src} source
        cd source
        ${workspace.install}
        ${workspace.usePlaywright}
        cd apps/${app}
        ${prepare}
        # NixOS's tests name a screen, which is not there. Chromium looks for it,
        # and then draws without WebGPU.
        unset DISPLAY
        playwright test ${lib.escapeShellArgs playwrightFlags} && exit
        # What was on the page when a test failed.
        tail -n +1 test-results/*/*.md || true
        exit 1
      '';
    };
  in
  {
    containers.machine = {
      environment = {
        systemPackages = workspace.nativeBuildInputs;
        variables = workspace.env // {
          PLAYWRIGHT_BROWSERS_PATH = toString (
            linux.playwright-driver.browsers.override (
              {
                withChromium = false;
                withFirefox = false;
                withWebkit = false;
              }
              // browsers
            )
          );
        };
      };
      # Pages are measured, also in Japanese, which is as wide as its letters.
      fonts.packages = [
        linux.liberation_ttf
        linux.noto-fonts-cjk-sans
        linux.noto-fonts-color-emoji
      ];
      # WebKit draws with it.
      hardware.graphics.enable = true;
      # A page without a network card thinks that it is offline. This one leads
      # nowhere. WebKit asks for a way out, and not only for a card.
      networking = {
        # Two pages that talk without a server between them find each other by
        # multicast DNS, as Chromium does not tell a page its address.
        firewall.allowedUDPPorts = [ 5353 ];
        localCommands = ''
          ip link add name nowhere type veth peer name other
          ip address add 192.0.2.1/24 dev nowhere
          ip link set dev nowhere up
          ip link set dev other up
          ip route add default dev nowhere
        '';
        useDHCP = false;
      };
      # Workerd comes from npm as a program for a usual Linux.
      programs.nix-ld.enable = true;
      users.users.tester.isNormalUser = true;
      virtualisation.vlans = [ ];
    };
    globalTimeout = 3 * 60 * 60;
    name = "browser-tests-${name}";
    testScript = ''
      import os
      import shutil

      machine.wait_for_unit("multi-user.target")
      status, _ = machine.execute(
          "su --login tester --command ${lib.getExe run} >&2", timeout=None
      )
      machine.copy_from_machine("/home/tester/source/apps/${app}/playwright-report")
      if status != 0:
          # Nix keeps the folder of a build that failed, but not what it made.
          shutil.move(
              machine.out_dir / "playwright-report", os.environ["NIX_BUILD_TOP"]
          )
      t.assertEqual(status, 0, "Some tests failed")
    '';
  }
)
