{
  callPackage,
  gphoto2,
  lib,
  libgphoto2,
  makeWrapper,
  nodejs_24,
  stdenvNoCC,
}:

# The program of `packages/companion`, for `nix run .#companion`.

let
  # Sony's a7C II is known by name only after 2.5.34. Goes with the next release.
  cameras = gphoto2.override {
    libgphoto2 = libgphoto2.overrideAttrs (
      {
        postPatch ? "",
        ...
      }:
      {
        postPatch = postPatch + ''
          substituteInPlace camlibs/ptp2/library.c --replace-fail \
            '{"Sony:ILCE-7C (Control)",' \
            '{"Sony:ILCE-7CM2 (Control)", 0x054c, 0x0e8c, PTP_CAP|PTP_CAP_PREVIEW},
             {"Sony:ILCE-7C (Control)",'
        '';
      }
    );
  };
  workspace = callPackage ./tests/workspace.nix { } { names = [ "@shikanime-studio/companion" ]; };
in

stdenvNoCC.mkDerivation {
  inherit (workspace) env src;
  inherit ((lib.importJSON ../packages/companion/package.json)) version;
  buildPhase = ''
    runHook preBuild
    export HOME="$TMPDIR/home"
    mkdir -p "$HOME"
    ${workspace.install}
    pnpm --filter @shikanime-studio/companion build
    runHook postBuild
  '';
  # It starts `npx`, which fetches what speaks for each assistant, and `gphoto2`,
  # which speaks with cameras.
  installPhase = ''
    runHook preInstall
    install -D packages/companion/dist/studio-companion.js \
      $out/lib/studio-companion.js
    makeWrapper ${lib.getExe nodejs_24} $out/bin/studio-companion \
      --add-flags $out/lib/studio-companion.js \
      --suffix PATH : ${
        lib.makeBinPath [
          cameras
          nodejs_24
        ]
      }
    runHook postInstall
  '';
  meta = {
    description = "Connects Codex, Claude or a camera on a computer to our apps";
    license = lib.licenses.asl20;
    mainProgram = "studio-companion";
  };
  nativeBuildInputs = workspace.nativeBuildInputs ++ [ makeWrapper ];
  pname = "studio-companion";
}
