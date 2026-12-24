{
  description = "Lyren development tools";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/7cc0bff31a3a705d3ac4fdceb030a17239412210";

  outputs = { nixpkgs, ... }: {
    devShells = nixpkgs.lib.genAttrs [ "aarch64-darwin" "x86_64-linux" ] (system: {
      default = import ./shell.nix { pkgs = nixpkgs.legacyPackages.${system}; };
      full = import ./shell.nix {
        pkgs = nixpkgs.legacyPackages.${system};
        withMLIR = true;
      };
    });
    packages.aarch64-darwin = with nixpkgs.legacyPackages.aarch64-darwin; rec {
      # The pinned nixpkgs predates mold's Mach-O linker, which 3.1.0 adds.
      mold = builtins.fetchTarball {
        name = "mold-3.1.0";
        url = "https://github.com/rui314/mold/releases/download/v3.1.0/mold-3.1.0-arm64-macos.tar.gz";
        sha256 = "sha256-TyPjXrPFk0/I9CuMcMHnKeyVMs82tXu59iGdvTReFLI=";
      };
      # A plain derivation keeps the Darwin SDK out of the shell's build inputs.
      dev = builtins.derivation {
        name = "lyren-dev-tools";
        system = "aarch64-darwin";
        builder = "${bash}/bin/bash";
        tools = map lib.getBin [
          bash coreutils diffutils findutils gitMinimal gnugrep gnused jq hyperfine
        ] ++ [ mold ];
        args = [ "-ec" ''
          ${coreutils}/bin/mkdir -p "$out/nix-support"
          echo "$tools" > "$out/nix-support/propagated-user-env-packages"
        '' ];
      };
    };
  };
}
