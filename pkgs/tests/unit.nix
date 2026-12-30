{ callPackage, stdenvNoCC }:

# The unit tests of every workspace.

let
  workspace = callPackage ./workspace.nix { };
in
stdenvNoCC.mkDerivation (
  workspace { }
  // {
    buildPhase = ''
      runHook preBuild
      # Several projects share the machine, so a test can take five times as
      # long here as alone. Vitest's own limit is 5 seconds.
      pnpm -r --reporter=append-only --if-present --no-bail test --testTimeout=30000
      runHook postBuild
    '';
    dontFixup = true;
    installPhase = "touch $out";
    name = "unit-tests";
  }
)
