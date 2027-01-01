{
  callPackage,
  lib,
  nodejs_24,
  playwright-test,
  pnpm_10,
}:

# What every test of this repository starts from: the sources of some
# workspaces and of all that they use, and how to install their dependencies. It
# is no derivation: an installed copy has 2 GB, which nobody wants to keep in a
# store for each change.

let
  pnpm = pnpm_10.override { nodejs-slim = nodejs_24; };
  root = ../..;
  manifestOf = path: lib.importJSON (root + "/${path}/package.json");

  # Every workspace by its name: { "@shikanime-studio/fade" = "apps/fade"; … }
  workspaces = lib.listToAttrs (
    lib.concatMap
      (
        group:
        map (name: lib.nameValuePair (manifestOf "${group}/${name}").name "${group}/${name}") (
          lib.filter (name: lib.pathExists (root + "/${group}/${name}/package.json")) (
            lib.attrNames (builtins.readDir (root + "/${group}"))
          )
        )
      )
      [
        "apps"
        "packages"
      ]
  );

  usedBy =
    name:
    let
      manifest = manifestOf workspaces.${name};
    in
    lib.filter (used: workspaces ? ${used}) (
      lib.attrNames (manifest.dependencies or { } // manifest.devDependencies or { })
    );

  withUsed =
    names:
    map ({ key }: key) (
      lib.genericClosure {
        operator = { key }: map (key: { inherit key; }) (usedBy key);
        startSet = map (key: { inherit key; }) names;
      }
    );

  sourceOf =
    paths:
    lib.fileset.toSource {
      inherit root;
      # Only what git knows, so that nothing built or installed here gets in.
      fileset = lib.fileset.intersection (lib.fileset.gitTracked root) (lib.fileset.unions paths);
    };

  # What pnpm reads to install.
  manifests = [
    (root + "/package.json")
    (root + "/pnpm-lock.yaml")
    (root + "/pnpm-workspace.yaml")
    (root + "/patches")
  ];

  companion = callPackage ../companion.nix { };
  registry = callPackage ./registry.nix { } (root + "/pnpm-lock.yaml");
in

{
  # The names of workspaces, or nothing for all of them.
  names ? [ ],
  # Whether the sources of all are there, for one that reads them.
  whole ? names == [ ],
}:

let
  chosen = if names == [ ] then lib.attrNames workspaces else withUsed names;
in
{
  env = {
    CI = "true";
    # Nobody answers in the sandbox.
    CLOUDFLARE_CF_FETCH_ENABLED = "false";
    WRANGLER_SEND_METRICS = "false";
  }
  # It is written in Rust, and would otherwise be built by the tests.
  // lib.optionalAttrs (lib.elem "@shikanime-studio/companion" chosen) {
    STUDIO_COMPANION_PROGRAM = lib.getExe' companion.program "studio-companion";
  };
  # Installs the dependencies, in a copy of `src`.
  install = ''
    node ${./serve-registry.mjs} ${registry} "$HOME/registry" &
    while [ ! -s "$HOME/registry" ]; do sleep 0.1; done
    # The version of pnpm in `package.json` would have to be downloaded. In a
    # file, this also reaches a pnpm that a test starts.
    mkdir -p "$HOME/.config/pnpm"
    echo manage-package-manager-versions=false > "$HOME/.config/pnpm/rc"
    npm_config_registry="$(<"$HOME/registry")"
    export npm_config_registry
    pnpm install --frozen-lockfile --ignore-scripts --reporter=append-only ${
      lib.escapeShellArgs (lib.optionals (names != [ ]) (map (name: "--filter=${name}") chosen))
    }
    kill %1
  '';
  nativeBuildInputs = [
    nodejs_24
    pnpm
  ];
  src = sourceOf (
    manifests
    # Tailwind looks for class names in all that is not ignored, and reloads the
    # page when that changes.
    ++ [ (root + "/.gitignore") ]
    # A test checks what agents read. It stands beside the workspaces.
    ++ lib.optionals whole [
      (root + "/.agents")
      (root + "/AGENTS.md")
      (root + "/apps/AGENTS.md")
      (root + "/packages/AGENTS.md")
    ]
    ++ map (name: root + "/${workspaces.${name}}") (if whole then lib.attrNames workspaces else chosen)
  );
  # A browser only works with the Playwright that it was built for, so the one
  # of the project gives way to that of nixpkgs.
  usePlaywright = ''
    for package in @playwright/test playwright playwright-core; do
      for installed in node_modules/.pnpm/*/node_modules/"$package"; do
        rm -r "$installed"
        ln -s ${playwright-test}/lib/node_modules/$package "$installed"
      done
    done
  '';
}
