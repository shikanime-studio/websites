{
  inputs = {
    devenv = {
      inputs = {
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
      };
      url = "github:cachix/devenv";
    };
    devlib = {
      inputs = {
        devenv.follows = "devenv";
        flake-parts.follows = "flake-parts";
        git-hooks.follows = "git-hooks";
        nixpkgs.follows = "nixpkgs";
        treefmt-nix.follows = "treefmt-nix";
      };
      url = "github:shikanime-labs/devlib";
    };
    flake-parts = {
      inputs.nixpkgs-lib.follows = "nixpkgs";
      url = "github:hercules-ci/flake-parts";
    };
    git-hooks = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:cachix/git-hooks.nix";
    };
    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";
    treefmt-nix = {
      inputs.nixpkgs.follows = "nixpkgs";
      url = "github:numtide/treefmt-nix";
    };
  };
  nixConfig = {
    extra-substituters = [
      "https://cachix.cachix.org"
      "https://devenv.cachix.org"
      "https://shikanime-studio.cachix.org"
      "https://shikanime-labs.cachix.org"
      "https://nix-community.cachix.org"
    ];
    extra-trusted-public-keys = [
      "cachix.cachix.org-1:eWNHQldwUO7G2VkjpnjDbWwy4KQ/HNxht7H4SSoMckM="
      "devenv.cachix.org-1:w1cLUi8dv3hnoSPGAuibQv+f9TZLr6cv/Hm9XgU50cw="
      "shikanime-studio.cachix.org-1:KxV6aDFU81wzoR9u6pF1uq0dQbUuKbodOSP8/EJHXO0="
      "shikanime-labs.cachix.org-1:ZaVsINKHNJYGzOvNLqwQn3siqkGiFmHyZB5ywqUqpcU="
      "nix-community.cachix.org-1:mB9FSh9qf2dCimDSUo8Zy7bkq5CX+/rkCWyvRCYg3Fs="
    ];
  };
  outputs =
    inputs@{
      devenv,
      devlib,
      flake-parts,
      git-hooks,
      treefmt-nix,
      ...
    }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      imports = [
        devenv.flakeModule
        devlib.flakeModule
        git-hooks.flakeModule
        treefmt-nix.flakeModule
      ];
      perSystem =
        {
          lib,
          pkgs,
          self',
          ...
        }:
        {
          checks =
            let
              inherit (self'.legacyPackages) tests;
              apps = removeAttrs tests.browser (
                lib.filter (name: lib.hasPrefix "fade" name && name != "fade-short") (lib.attrNames tests.browser)
              );
            in
            {
              unit-tests = tests.unit;
            }
            # They run in NixOS, for which a Mac needs a builder with Linux.
            // lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux (
              lib.mapAttrs' (name: lib.nameValuePair "browser-tests-${name}") apps
            );
          devenv.shells.default = {
            imports = [
              devlib.devenvModules.git
              devlib.devenvModules.javascript
              devlib.devenvModules.nix
              devlib.devenvModules.shell
            ];
            gitignore = {
              content = [
                ".alchemy/"
                "apps/fade/.tanstack"
                "blob-report"
                "playwright-report"
                "test-results"
              ];
              templates = [ "repo:shikanime-labs/gitignore/refs/heads/main/Wrangler.gitignore" ];
            };
            treefmt.config = {
              programs = {
                rustfmt = {
                  edition = "2024";
                  enable = true;
                };
                sqlfluff = {
                  dialect = "sqlite";
                  enable = true;
                };
                sqlfluff-lint.enable = true;
                taplo.enable = true;
                wgslfmt.enable = true;
              };
              settings.formatter.autocorrect.options =
                let
                  json = pkgs.formats.json { };
                  # Between two placeholders, it can't tell that a text is
                  # Japanese, and would make its comma an English one.
                  configFile = json.generate "autocorrect.json" { rules.halfwidth-punctuation = 0; };
                in
                [
                  "--config"
                  "${configFile}"
                ];
            };
          };
          legacyPackages.tests = pkgs.callPackage ./pkgs/tests { };
          packages.companion = pkgs.callPackage ./pkgs/companion.nix { };
        };
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
    };
}
