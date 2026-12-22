{ pkgs ? import <nixpkgs> { } }:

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
    ++ lib.optionals stdenv.isDarwin [ llvmPackages_17.mlir ];
  # The Darwin packer invokes Apple's clang and ld through xcrun.
  shellHook = pkgs.lib.optionalString pkgs.stdenv.isDarwin ''
    unset DEVELOPER_DIR SDKROOT
  '';
}
