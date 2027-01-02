# Real workspace scale probe

[workspace.lyr](workspace.lyr) (full dialect; other probes here use S0) emits a deterministic portable ASCII cpio archive whose root selects S0 for the original packages on stdout for one decimal member count `10..1000` followed by LF and EOF (leading zeros, extra bytes or out-of-range counts exit 1 with empty stdout). [large.lyr](../../tests/compiler/workspace/large.lyr) tests the extra-byte JSON error, 1,000-member archive, and 250-member lint cache.

Each package has `.config.lyr` and one source: `app` depends on `left` and `right`, both importing from `shared`; the remaining `N - 4` libraries (`a00`..`j95` at 1,000) are grouped by 100 (`a` lists `a00`..`a99`, root lists groups plus the first 4). The CLI evaluates every config but plans only 4 sources (unlike [scale.md](scale.md)).

On cold/mixed in-memory walks, consecutive misses with identical `.config.lyr` text share compilation in a [worker](../../lyren/build/module_lanes.lyr) (≤8 members per worker, run per package name; failure falls back to individual evaluation; hits wait in an 8 KiB queue to preserve graph/package order; warm walks write directly; `--linked` runs each separately; distinct configs share nothing).

## Check the archive bytes

Entries batch in ≥4096-byte flushes (no padding; trailer flushes remainder). Verify both sides of the first group boundary and suite sizes:

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
for n in 104 105 250 1000; do
  printf '%s\n' "$n" | "$lyr" exec --dialect full .x/bench/workspace.lyr | cksum
done | cmp - <(printf '%s\n' \
  '3342641733 43675' '461113638 44268' '1561463307 103613' '2921543416 410908')
```

## Reproduce on macOS

In zsh at repo root with packed `lyr` on `PATH` (use a fresh `d=$(mktemp -d)` outside the workspace per size `n` in 10, 100, 1000):

```zsh
probe=.x/bench/workspace.lyr
lyr check --dialect full "$probe" && lyr lint "$probe"
n=10; d=$(mktemp -d); mkdir "$d/tree"
printf '%s\n' "$n" | lyr exec --dialect full "$probe" > "$d/input.cpio"
printf '%s\n' "$n" | lyr --ai exec --dialect full "$probe" -- --ai | cmp - "$d/input.cpio"
```

The first `--ai` formats driver errors as JSON; the [native program](../../lyren/build/commands.md#native-programs) needs `-- --ai` for JSON on bad counts (reproducing [diagnostics.lyr](../../lyren/build/diagnostics.lyr)). Verify status 1, empty stdout and exact error text for `'9\n'`, `'1001\n'`, `'010\n'`, `'10'`, `'10\nx'` (plain: `lyr: The tool stopped early.`; JSON: `{"severity":"error","code":"CLI","message":"The tool stopped early.","hint":"Run lyr --help for command usage."}`).

Unpack with `/usr/bin/tar -xf "$d/input.cpio" -C "$d/tree"` and verify `N + G + 1` configs and `2N + G + 1` files (`1,011` and `2,011` at `N = 1000`), then time `lyr build //app:main` (`TIMEFMT='%*E real %M peak'`) across:

1. **Cold & warm:** Expect `Built`, then `Reused`; `lyr test //app:main` prints `A`; record `shasum -a 256 .work/dev/app/* > ../cold`.
2. **Leaf edit (`a/a00/lib.lyr`: `-> n` -> `-> n + 1`):** Expect `Reused` and matching `../cold` checksums.
3. **Shared edit (`shared/lib.lyr`: `-> 32` -> `-> 33`):** Expect `Built`, test prints `C`; save `../edited`.
4. **Type error (`shared/lib.lyr`: `-> 33` -> `-> "x"`):** Expect exit 1 and `E11` with `../edited` intact; restore `shared/lib.lyr` and expect `Reused`.

## Rebuilds after library edits

[workspace.lyr](../../lyren/build/tests/workspace.lyr) runs [writes.lyr](../../lyren/build/tests/writes.lyr) in the bootstrap job over three [consumers](../../lyren/build/tests/writes/.config.lyr) of two [libraries](../../lyren/build/tests/packages/shared/) (direct `answer`, facade `answer`, facade `identity`; both `answer` calls reach private `increment`). With B0 `dev`, [body_keys.lyr](../../lyren/build/body_keys.lyr) must produce:

| Edit | Direct | Through facade | Identity only |
| --- | --- | --- | --- |
| None / unused private fn / restore rejected edit | Reused | Reused | Reused |
| Change `increment` / change `identity` | Changed / Reused | Changed / Reused | Reused / Changed |
| Add public `extra` / change its result `123` -> `"x"` | Reused | Rebuilt same | Rebuilt same |
| Change `extra` result `42` -> `123` | Reused | Reused | Reused |
| Unused text -> `"\x79"` / add escaped quote | Reused | Reused | Reused |
| Change `identity` after unused text | Reused | Reused | Changed |
| Unused text -> `"\\"` | Reused | Rebuilt same | Rebuilt same |

In the last row, [lexer.lyr](../../lyren/bootstrap/c0/core/lexer.lyr) decodes literals in place so [body_key.lyr](../../lyren/compiler/body_key.lyr) cannot locate the backslash run's start and keeps the full declaration. `Rebuilt same` means the key changed while the image matched byte for byte (at `641dc1208` the first three body edits caused 5 such rebuilds, now reused). Unknown names in unused bodies give `E19` leaving artifacts intact; restoring matches a clean build; damaged artifacts and truncated keys are repaired.

### An isolated library edit

On a clean archive of `641dc1208`, replacing only the bodies of `past_name`, `past_snake` and `past_layout` in `lyren/bootstrap/text/scan.lyr` with those from `c57746132^` (keeping `{pub}` and comments) gave identical outputs across all 146 images and 54 suites (and identical 112,801-byte `//editor:server --profile release` from `8bd004a5d`, turning its rebuild into a hit): whole-source driver had 16 changed / 29 rebuilt-same (2,124,871 bytes rewritten) / 101 reused; consumer-key driver had 16 changed / 0 rebuilt-same / 130 reused.

Three alternating macOS arm64 pairs (`8bd004a5d`, `lyr build --jobs 4` + 54-suite `lyr test --jobs 4`, local edit `// Local edit.` in `lyren/lsp/server.lyr`; median wall s and min–max; noisy load overlapping a VM test, no reliable speedup because library-edit hits re-check both linked units without updating the stamp):

| Build and test | Whole sources (s) | Consumer keys (s) |
| --- | ---: | ---: |
| Cold / Unchanged | 9.48 (5.81–11.09) / 6.67 (2.76–9.14) | 6.62 (6.38–33.65) / 3.13 (2.76–7.27) |
| Local edit | 3.69 (2.78–10.05) | 3.18 (2.78–6.23) |
| Scan edit / Repeat after | 5.21 (4.11–18.08) / 3.52 (2.49–13.14) | 6.42 (4.56–16.34) / 4.89 (4.78–5.15) |

### History replay for [#3326](https://github.com/lyren-lang/lyren/issues/3326)

Replaying `git rev-list --reverse --first-parent 139c4b84b..641dc1208` (100 commits, 92 binaries + 54 suites = 14,600 requests, booted once at `641dc1208` on macOS arm64; copying `.work/dev` per step and comparing rebuilt B0 images with `cmp` and the final `.work/dev` against a clean build): 23 commits triggered 149 rebuilds (144 changed images, 5 byte-identical rewrites totaling 1,030,460 bytes: `//coda/lift:lift` at `9eedd5aaf`/`125303614` 96,514 B, `//coda/component:compile_component` at `756502b76`/`a324dda37` 302,824 B, `//coda/graph:evaluate` at `66d01f09a` 231,784 B). All 146 final images/keys matched clean builds and all 54 suites passed. Drivers from `499744f95` and consumer-key `8bd004a5d` matched every commit's counts because those 5 commits changed declarations/dependencies. (The 21 same-image rebuilds in [#19][replay] used older commits/syntax and are not directly comparable.)

[replay]: https://github.com/lyren-lang/lyren/issues/19#issuecomment-8048457024

## Earlier measurements

Historical results from when `lyr` was `lr`, sources ended in `.lr`, and the root listed all members directly (configs are now evaluated modules, so cold times are not comparable).

- **Native workspace (#248, Darwin 25.6.0 arm64, zsh 5.9.2, [Darwin package](../../lyren/build/native_darwin.md#workspace-integration) at [b37d3c3](https://github.com/lyren-lang/lyren/tree/b37d3c3), 1,000 members, 401,633-byte archive, 2,001 files / 8,032 KiB, `.work` 4,024 KiB incl. 1,001 cached manifests, 1,479-byte B0, 16-byte key):** Cold `Built` 4.418 s / 2,688 KiB; unchanged `Reused` 0.692 & 0.695 s / 2,480 KiB; edit `a00` `Reused` 0.715 s / 2,480 KiB; edit `shared` `Built` 0.710 s / 2,544 KiB (`A` -> `C`); type error `Exit 1, E11` 0.730 s / 2,448 KiB; restore `Reused` 0.695 s / 2,480 KiB.
- **Indexed lookup (#221, Darwin 25.6.0 arm64, local packed CLI; wall s / peak RSS KiB; 1,479-byte B0; 51,269-byte planner replay matched twice under 5 B budget; before fix, `lr229final` built 821 in 29.732 s and hit Fuel at 822 in 29.546 s, while `p000..` config check passed 924 in 14.395 s and hit Fuel at 925 in 14.577 s):**

| Members | Cold build | Unchanged | Config check (`p000`.. names) |
| ---: | ---: | ---: | ---: |
| 10 / 100 | 0.116 / 6672 \| 0.609 / 7120 | 0.036 / 5232 \| 0.219 / 5520 | 0.014 / 4560 \| 0.076 / 4608 |
| 821 / 822 | 4.611 / 10176 \| 4.799 / 11136 | 1.860 / 7744 \| 1.700 / 7984 | 0.572 / 4944 \| 0.567 / 4960 |
| 924 / 925 | 5.387 / 11280 \| 5.088 / 9456 | 2.059 / 9104 \| 1.877 / 7952 | 0.641 / 4992 \| 0.638 / 5008 |
| 1000 | 5.788 / 11632 | 2.047 / 8240 | 0.691 / 5072 |

- **Earlier `lr208c` (Darwin 25.6.0 / macOS 26.6.2 arm64, `86bf2da665e7`, SHA-256 `7e136c8f2ddb98480b27bf8884a4cd71a9e0d13a77ce30d365a17c2614ce07b2`, B0 dev profile since [Darwin native](../../lyren/build/workspace.lyr) relinks):**
  - `N = 10` (archive 4,643 B, root 503 B, extracted 84 KiB, `.work` 8 KiB): cold 0.126/6576, warm 0.088/6448, leaf 0.088/6416, shared 0.127/6656, E11 0.116/6784, restored 0.087/5168 (`lyr pkg list` matched).
  - `N = 100` (40,733 B, root 3,203 B, extracted 804 KiB, `.work` 8 KiB): cold 1.246/7072, warm 1.207/6848, leaf 1.208/6784, shared 1.243/7040, E11 1.235/6992, restored 1.206/6800.
  - `N = 1000` (401,633 B, root 30,203 B, extracted 8,032 KiB): cold `lyr: Fuel` at 47.247 s / 9,904 KiB (reproduced in [plan.lyr](../../lyren/build/plan.lyr) on the 51,269-byte input under 5 B fuel / 65,534-byte limit; native config/source checks passed). Bisection with retained `.work`: **821 built** (root 24,833 B, 35.839 s, 7,424 KiB), **822 hit Fuel** (root 24,863 B, 35.832 s, 8,576 KiB); `p000..` variant hit Fuel in `lyr check .config.lyr` at 925 (passed 924).

## A boot after an edit

Measured 2026-12-28 on a 4-vCPU Linux 6.18 VM. Each table compares two consecutive interleaved revisions (seconds; dummy edit that no tool requires). Host speed varied between tables, so compare only within each table.

1. **Smaller parts (`de15af2b5` -> [smaller parts](../../lyren/bootstrap/b0/native/README.md#reuse), median of 3 boots)** and **Texts that hold (re-timed on slower host; last 2 rows median of 2; in 58 commits to `530c9c714`, `next_module` changed text in 4, `optimize` in 5, packer in 6 only for new limits):**

| Edit | `de15af2b5` -> Smaller parts | Smaller parts -> Texts that hold |
| --- | ---: | ---: |
| None | 0.5 -> 0.5 | 0.5 -> 0.3 |
| One tool (`lyren/lint/lint.lyr`) | 1.9 -> 1.9 | 2.3 -> 0.8 |
| Ten-unit module (`lyren/std/text/rules/ascii.lyr`) | — | 3.0 -> 1.6 |
| Full checker (`lyren/elaborate/scope.lyr`) | 9.6 -> 3.4 | 4.0 -> 3.0 |
| Tool limits (`.x/tool_sizes.lyr`) | 11.7 -> 1.9 | 2.2 -> 0.8 |
| Coda (`coda/graph/fold.lyr`) | 8.8 -> 6.6 | 7.3 -> 6.6 |
| Packer (`.x/reuse.lyr`) | 11.6 -> 9.5 | 10.6 -> 10.2 |
| `LYREN_BOOT_REBUILD=1` | 12.0 -> 11.8 | 13.4 -> 13.0 |

2. **[One queue](../../lyren/bootstrap/b0/native/README.md#coda-in-a-boot)** (keeps `lift` outputs; install ~55 vs 41 MiB; last 3 rows median of 2), **[Tools that come early](../../lyren/bootstrap/b0/native/README.md#tools-that-come-early)** (lowers each module once, starts edited tools first; last 5 rows mean of 2), and **[Shared passes](../../coda/graph/crew.md)** (multi-process passes + in-process compare/link; median of 5 boots, 3–5 for last 4 rows):

| Edit | Texts hold -> One queue | One queue -> Early tools | Early tools -> Shared passes |
| --- | ---: | ---: | ---: |
| None | 0.4 -> 0.2 | 0.4 -> 0.1 | 0.3 -> 0.1 |
| One tool (`lyren/lint/lint.lyr`) | 0.9 -> 0.8 | 1.0 -> 0.6 | 0.7 -> 0.5 |
| Full filter (`lyren/elaborate/scope.lyr`) | 3.2 -> 2.7 | 2.8 -> 1.7 | 1.9 -> 1.6 |
| `lsp_check` only (`lyren/elaborate/unify.lyr`) | — | 2.5 -> 1.7 | 1.6 -> 1.3 |
| Tool limits (`.x/tool_sizes.lyr`) | 0.9 -> 0.8 | 0.9 -> 0.6 | 0.6 -> 0.4 |
| Coda (`coda/graph/fold.lyr`) | 6.0 -> 1.1 | 1.4 -> 1.0 | 1.0 -> 0.8 |
| Ten-unit module (`lyren/std/text/rules/ascii.lyr`) | 1.8 -> 1.6 | 1.8 -> 1.2 | 1.3 -> 1.0 |
| Coda inliner (`coda/graph/inline.lyr`, changes limit) | 9.8 -> 5.5 | 6.1 -> 6.0 | 6.1 -> 5.7 |
| Coda codegen (`coda/arch/x64/distances.lyr`, changes limit) | 10.7 -> 6.4 | 6.7 -> 6.5 | 6.2 -> 5.7 |
| Packer (`.x/reuse.lyr`) | 10.8 -> 7.6 | 7.5 -> 6.7 | 7.7 -> 7.4 |
| `LYREN_BOOT_REBUILD=1` | 13.2 -> 11.2 | 11.3 -> 11.3 | 12.2 -> 12.1 |

In the final step, only rows 2–4 and `ascii.lyr` have an edited tool that can run early; the rest gain mostly from in-process file operations.
