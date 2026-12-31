{
  callPackage,
  liberation_ttf,
  makeFontsConf,
  noto-fonts-cjk-sans,
  noto-fonts-color-emoji,
  playwright-driver,
  playwright-test,
  stdenvNoCC,
}:

# The unit tests of every workspace. Those of components open Chromium.

let
  workspace = callPackage ./workspace.nix { };
  common = workspace { };
in
stdenvNoCC.mkDerivation (
  common
  // {
    buildPhase = ''
      runHook preBuild
      # Several projects share the machine, so a test can take five times as
      # long here as alone. Vitest's own limit is 5 seconds. Each project uses
      # all processors by itself, so more than two at once only makes the slow
      # tests run out of time.
      pnpm -r --workspace-concurrency=2 --reporter=append-only --if-present \
        --no-bail test --testTimeout=30000
      runHook postBuild
    '';
    dontFixup = true;
    env = common.env // {
      FONTCONFIG_FILE = makeFontsConf {
        fontDirectories = [
          liberation_ttf
          noto-fonts-cjk-sans
          noto-fonts-color-emoji
        ];
      };
      PLAYWRIGHT_BROWSERS_PATH = playwright-driver.browsers.override {
        withChromium = false;
        withFirefox = false;
        withWebkit = false;
      };
    };
    installPhase = "touch $out";
    name = "unit-tests";
    # A browser only works with the Playwright that it was built for, so the one
    # of the project gives way to that of nixpkgs, as in devlib's tester.
    preBuild = common.preBuild + ''
      for package in playwright playwright-core; do
        for installed in node_modules/.pnpm/*/node_modules/$package; do
          rm -r "$installed"
          ln -s ${playwright-test}/lib/node_modules/$package "$installed"
        done
      done
    '';
  }
)
