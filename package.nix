{
  lib,
  stdenvNoCC,
  apple-sdk,
  bash,
  callPackage,
  coreutils,
  diffutils,
  findutils,
  gitMinimal,
}:

let
  inherit (stdenvNoCC.hostPlatform) isDarwin isLinux;
  # As an argument, callPackage would fill it with the mold of nixpkgs.
  mold = callPackage ./.x/nix/mold.nix { };
in
stdenvNoCC.mkDerivation {
  pname = "lyren";
  version = "unstable";
  src = lib.fileset.toSource {
    root = ./.;
    fileset = lib.fileset.unions [
      ./.config.lyr
      (lib.fileset.difference ./.x ./.x/nix)
      ./coda
      ./lyren
      ./qy/error/.config.lyr
      ./tono
      ./tests/bootstrap/lower.b0
    ];
  };

  strictDeps = true;
  nativeBuildInputs = [
    bash
    diffutils
  ];

  postPatch =
    lib.optionalString isDarwin ''
      substituteInPlace .x/boot.sh \
        --replace-fail '$(/usr/bin/xcrun --sdk macosx --show-sdk-path)' \
          '${apple-sdk}/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk' \
        --replace-fail '/usr/bin/xcrun --sdk macosx --show-sdk-version' 'echo ${apple-sdk.version}' \
        --replace-fail '/usr/bin/shasum -a 256' sha256sum
    ''
    + lib.optionalString isLinux ''
      # The sandbox has no /usr/bin/env.
      substituteInPlace .x/native_host.lyr lyren/std/host.lyr \
        --replace-fail /usr/bin/env ${coreutils}/bin/env
      # The package brings its own programs, so it works with an empty PATH.
      substituteInPlace lyren/build/native/system.lyr \
        --replace-fail '"/usr/bin:/bin:' \
          '"${coreutils}/bin:${findutils}/bin:${gitMinimal}/bin:/usr/bin:/bin:'
    '';

  buildPhase = ''
    runHook preBuild
    export CI=1
    ${lib.optionalString isDarwin "export LYREN_LD=${mold}/bin/ld64.mold"}
    bash .x/boot.sh --jobs "$((NIX_BUILD_CORES > 64 ? 64 : NIX_BUILD_CORES))"
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall
    mkdir -p "$out/bin" "$out/libexec"
    cp -a "$(dirname "$(cat .work/boot-path)")/workspace-tools" "$out/libexec/lyren"
    ln -s ../libexec/lyren/lyr "$out/bin/lyr"
    runHook postInstall
  '';

  # The driver checks the digests of its sibling executables.
  dontFixup = true;
  doInstallCheck = true;
  installCheckPhase = ''
    runHook preInstallCheck
    mkdir "$TMPDIR/example"
    cp lyren/compiler/examples/next/frames.lyr "$TMPDIR/example/"
    (
      cd "$TMPDIR/example"
      printf 'the frame has 300 bytes\nthe packet is too short\nvalue ()\n' > expected
      "$out/bin/lyr" exec --dialect full --interpret frames.lyr > interpreted
      cmp expected interpreted
      echo 'let x := 5' > unit.lyr
      "$out/bin/lyr" check --dialect s0 unit.lyr
      mkdir -p "$TMPDIR/home/.config/nvim"
      HOME="$TMPDIR/home" XDG_CONFIG_HOME="$TMPDIR/home/.config" \
        "$out/bin/lyr" editor list > editors
      grep -Eq '^neovim +yes ' editors
      "$out/bin/lyr" build --dialect full frames.lyr --out frames
      ./frames > compiled
      cmp expected compiled
    )
    runHook postInstallCheck
  '';

  meta = {
    description = "Functional systems language with a native compiler and interpreter";
    homepage = "https://lyren.cc";
    license = lib.licenses.asl20;
    mainProgram = "lyr";
    platforms = [
      "aarch64-darwin"
      "x86_64-linux"
    ];
  };
}
