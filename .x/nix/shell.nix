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
  ] ++ lib.optionals stdenv.isLinux [ time ];
  # The Darwin packer uses the host SDK and linker.
  shellHook = pkgs.lib.optionalString pkgs.stdenv.isDarwin ''
    unset DEVELOPER_DIR SDKROOT
  '';
}
