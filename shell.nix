{ pkgs ? import <nixpkgs> { } }:

pkgs.mkShellNoCC {
  packages = with pkgs; [
    bash
    coreutils
    gnused
  ] ++ lib.optionals stdenv.isDarwin [
    llvmPackages_17.mlir
  ];
}
