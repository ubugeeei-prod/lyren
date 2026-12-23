{ pkgs ? import <nixpkgs> { }, withMLIR ? false }:

pkgs.mkShellNoCC {
  packages = with pkgs; [
    bash
    coreutils
    diffutils
    findutils
    gitMinimal
    gnugrep
    gnused
    hyperfine
    jq
  ] ++ lib.optionals stdenv.isLinux [ time ]
    ++ lib.optionals (withMLIR && stdenv.isDarwin) [ llvmPackages_17.mlir ];
  # The Darwin packer uses the host SDK and linker.
  shellHook = pkgs.lib.optionalString pkgs.stdenv.isDarwin ''
    unset DEVELOPER_DIR SDKROOT
  '';
}
