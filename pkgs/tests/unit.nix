{
  autoPatchelfHook,
  cacert,
  callPackage,
  lib,
  liberation_ttf,
  makeFontsConf,
  noto-fonts-cjk-sans,
  noto-fonts-color-emoji,
  playwright-driver,
  stdenv,
  stdenvNoCC,
}:

# The unit tests of every workspace. Those of components open Chromium.

let
  workspace = callPackage ./workspace.nix { } { };
in
stdenvNoCC.mkDerivation {
  inherit (workspace) src;
  # Tests listen on ports of the machine, which macOS has to be told.
  __darwinAllowLocalNetworking = true;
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
  configurePhase = ''
    runHook preConfigure
    export HOME="$TMPDIR"
    ${workspace.install}
    patchShebangs node_modules/.pnpm >/dev/null
    ${workspace.usePlaywright}
    runHook postConfigure
  '';
  dontFixup = true;
  env = workspace.env // {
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
  nativeBuildInputs =
    workspace.nativeBuildInputs
    # Workerd does not start without, also when it asks nobody.
    ++ [ cacert ]
    ++ lib.optional stdenv.hostPlatform.isLinux autoPatchelfHook;
  # Workerd comes from npm as a program for a usual Linux, and looks for its
  # loader and libraries. What Node loads into itself finds them there, and
  # sharp breaks when it is changed.
  preBuild = lib.optionalString stdenv.hostPlatform.isLinux ''
    addAutoPatchelfSearchPath ${lib.getLib stdenv.cc.cc}/lib
    autoPatchelf node_modules/.pnpm/@cloudflare+workerd-*
  '';
}
