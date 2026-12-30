{
  callPackage,
  gnumake,
  iproute2,
  lib,
  liberation_ttf,
  mesa,
  node-gyp,
  nodejs_24,
  noto-fonts-cjk-sans,
  noto-fonts-color-emoji,
  python3,
  stdenv,
  testers,
  util-linux,
}:

# The browser tests of one app, against a server that they start.
{
  # The app, as its folder in `apps` is called.
  app ? name,
  # Other apps that its tests start.
  beside ? [ ],
  browsers ? { },
  name,
  playwrightFlags ? [ ],
  # What is done in the folder of the app before the tests.
  prepare ? "",
  # Dependencies that are built here, as npm has no program for them.
  rebuilt ? [ ],
  # Whether the app reads the sources of every workspace.
  whole ? false,
}:

let
  workspace = callPackage ./workspace.nix { };
  common = workspace {
    inherit whole;
    names = map (name: "@shikanime-studio/${name}") ([ app ] ++ beside);
  };
in
(testers.playwright (
  common
  // {
    inherit browsers playwrightFlags;
    env =
      common.env
      // lib.optionalAttrs (stdenv.hostPlatform.isLinux && browsers.withWebkit or false) {
        # WebKit draws with it, and looks for it where other systems have it.
        __EGL_VENDOR_LIBRARY_FILENAMES = "${mesa}/share/glvnd/egl_vendor.d/50_mesa.json";
      };
    # What was on the page when a test failed.
    failureHook = "tail -n +1 test-results/*/*.md || true";
    # Pages are measured, also in Japanese, which is as wide as its letters.
    fonts = [
      liberation_ttf
      noto-fonts-cjk-sans
      noto-fonts-color-emoji
    ];
    name = "browser-tests-${name}";
    nativeBuildInputs =
      common.nativeBuildInputs
      ++ lib.optionals stdenv.hostPlatform.isLinux [
        iproute2
        util-linux
      ]
      ++ lib.optionals (rebuilt != [ ]) [
        gnumake
        node-gyp
        python3
        stdenv.cc
      ];
    preBuild =
      common.preBuild
      + lib.concatMapStrings (name: ''
        (
          cd node_modules/.pnpm/${name}@*/node_modules/${name}
          node-gyp rebuild --release --nodedir=${nodejs_24}
        )
      '') rebuilt
      + lib.optionalString (prepare != "") ''
        (cd apps/${app} && ${prepare})
      ''
      + lib.optionalString stdenv.hostPlatform.isLinux ''
        # The sandbox has no network card, so a page would think that it is
        # offline. This one leads nowhere.
        withNetworkCard() {
          unshare --user --map-root-user --net sh -c '
            set -e
            ip link set dev lo up
            ip link add name nowhere type veth peer name other
            ip address add 192.0.2.1/24 dev nowhere
            ip link set dev nowhere up
            ip link set dev other up
            # WebKit asks for a way out, and not only for a card.
            ip route add default dev nowhere
            exec "$@"
          ' sh "$@"
        }
        if withNetworkCard true; then
          playwright() { withNetworkCard playwright "$@"; }
        else
          echo "No network card can be made here, so pages think they are offline."
        fi
      '';
    testRoot = "apps/${app}";
  }
)).overrideAttrs
  {
    # The report also tells of a test that passed only the second time.
    installPhase = ''
      if [ -d playwright-report ]; then
        cp --recursive playwright-report $out
      else
        touch $out
      fi
    '';
  }
