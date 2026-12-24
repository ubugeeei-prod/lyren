# Real workspace scale probe

[workspace.lyr](workspace.lyr) emits a deterministic portable ASCII cpio
archive on stdout. It accepts one decimal member count from 10 through
1000 with LF and EOF. Intermediate sizes support bisection. Leading zeros,
extra bytes and out-of-range counts trap before any archive bytes are sent.

Each package has its own manifest and one source. The application depends
on left and right, which both import the same exported function from
shared. The remaining N − 4 libraries (a00 through j95 at 1000) are
unrelated. The CLI reads their manifests, but only four source files are
in the build plan. This exercises workspace discovery, planning and reuse
of one output. The [synthetic DAG](scale.md) measures a different workload.

## Reproduce on macOS

Start at the repository root in zsh with a packed lyren on PATH. Use a fresh
temporary directory for each size. Apple's tar reads cpio and creates the
member directories. Keep the archive and checksums outside the workspace.

```
lyren check .x/bench/workspace.lyr
lyren lint .x/bench/workspace.lyr
n=10
d=$(mktemp -d)
mkdir "$d/tree"
printf '%s\n' "$n" | lyren exec .x/bench/workspace.lyr > "$d/input.cpio"
printf '%s\n' "$n" | lyren exec .x/bench/workspace.lyr | cmp - "$d/input.cpio"
/usr/bin/tar -xf "$d/input.cpio" -C "$d/tree"
cd "$d/tree"
grep -c ':member=' .config.lyr
find . -type f | wc -l
du -sk .
TIMEFMT='%*E real %M peak'
time lyren build //app:main
```

Expect N bindings and 2N + 1 files. Repeat with 100, 821, 822, 924, 925
and 1000. If a cold build fails, record its exit status and diagnostic
before continuing with the next size. For a
successful cold build, expect `Built`, then `Reused` on the next build
and the single byte `A` on stdout from the untimed test.

```
du -sk .work
wc -c .work/dev/app/*
time lyren build //app:main
lyren test //app:main
shasum -a 256 .work/dev/app/* > ../cold
```

Change only a00. Expect `Reused` and both checksums unchanged.

```
printf 'let leaf : u32 -> u32 :=\n  | n -> n + 1\n' > a00/lib.lyr
time lyren build //app:main
shasum -a 256 -c ../cold
```

Change only shared. Expect `Built` and `C` because both calls now return
one more. Save the new artifact and key digests.

```
printf 'let base : u32 -> u32 :=\n  | _ -> 33\n' > shared/lib.lyr
time lyren build //app:main
lyren test //app:main
shasum -a 256 .work/dev/app/* > ../edited
```

Introduce a type error in shared. Require exit 1 and E11. Both previous
files should survive unchanged. Restore the good input and expect `Reused`.

```
printf 'let base : u32 -> u32 :=\n  | _ -> true\n' > shared/lib.lyr
time lyren build //app:main
echo $?
shasum -a 256 -c ../edited
printf 'let base : u32 -> u32 :=\n  | _ -> 33\n' > shared/lib.lyr
time lyren build //app:main
```

The results below were measured while the command was called `lr` and sources
ended in `.lr`. This page writes the new names. Archives and root manifests
are now slightly larger than in the tables.

## Native workspace results for #248

The [Darwin package](../../lyren/build/native_darwin.md#workspace-integration)
at [b37d3c3](https://github.com/ubugeeei-prod/lyren/tree/b37d3c3) built
the 1,000-member workspace in 4.418 seconds. Two unchanged builds took
0.692 and 0.695 seconds. The graph contains 1,000 members, but only four
source files contribute to this target.

These are consecutive observations on Darwin 25.6.0 arm64. Each row
times one `lyren build //app:main` with zsh 5.9.2. Cold means a fresh
extraction without `.work`. Filesystem caches were left alone. Generation,
extraction, tests and checksum checks were outside the timed intervals.

| Input | Result | Seconds | Peak RSS (KiB) |
| --- | --- | ---: | ---: |
| Cold | Built | 4.418 | 2688 |
| Unchanged | Reused | 0.692 | 2480 |
| Unchanged again | Reused | 0.695 | 2480 |
| Edit a00 | Reused | 0.715 | 2480 |
| Edit shared | Built | 0.710 | 2544 |
| Type error in shared | Exit 1, E11 | 0.730 | 2448 |
| Restore shared | Reused | 0.695 | 2480 |

Two generator runs produced the same 401,633-byte archive. The 2,001
extracted files occupied 8,032 KiB. After the cold build, `.work` occupied
4,024 KiB including 1,001 cached manifests, a 1,479-byte B0 artifact and
a 16-byte key. The unrelated edit preserved both checksums. Updating the
shared library changed the test output from `A` to `C`. The failed build
preserved the updated artifact and key, and the restored test printed `C`.

## Indexed lookup results for #221

One run per size on Darwin 25.6.0 arm64 with the packed CLI rebuilt
locally. Each cell reports elapsed seconds / peak RSS in KiB from zsh
time. Cold builds used fresh extractions. The next build used the same
tree. Both used the generator's original member names.

The last column isolates the configuration reader. In a separate copy
of the root `.config.lyr`, rename both the binding and path of each
unrelated library in order, from `a00`, `a01`, … to `p000`, `p001`, …
through `p995` at 1000. Leave the other four members unchanged. Run
`lyren check .config.lyr` on that copy. This keeps the shared prefix that
triggered the independent failure at 925.

| Members | Cold build | Unchanged | Config check with longer names |
| ---: | ---: | ---: | ---: |
| 10 | 0.116 / 6672 | 0.036 / 5232 | 0.014 / 4560 |
| 100 | 0.609 / 7120 | 0.219 / 5520 | 0.076 / 4608 |
| 821 | 4.611 / 10176 | 1.860 / 7744 | 0.572 / 4944 |
| 822 | 4.799 / 11136 | 1.700 / 7984 | 0.567 / 4960 |
| 924 | 5.387 / 11280 | 2.059 / 9104 | 0.641 / 4992 |
| 925 | 5.088 / 9456 | 1.877 / 7952 | 0.638 / 5008 |
| 1000 | 5.788 / 11632 | 2.047 / 8240 | 0.691 / 5072 |

Every size produced the same 1479-byte B0 artifact, reported `Reused`
on the second build and printed `A` under test. At 1000 the unrelated
edit reused both files, the shared edit rebuilt and printed `C`, and
the E11 failure preserved the artifact and key. Restoring the shared
source reused both. The 51,269-byte planner replay produced identical
output twice with the original five-billion-instruction budget.

Before the change, the local packed lr229final built 821 members in
29.732 s and exhausted fuel at 822 after 29.546 s. The longer-name check
passed at 924 in 14.395 s and exhausted fuel at 925 after 14.577 s.
These single observations establish pass/fail boundaries for this input.

## Earlier observations with lr208c

One run per case on Darwin 25.6.0 arm64, macOS 26.6.2, zsh 5.9.2,
checkout `86bf2da665e7`. The supplied packed lr208c had SHA-256
`7e136c8f2ddb98480b27bf8884a4cd71a9e0d13a77ce30d365a17c2614ce07b2`.
The generated dev profile uses B0 so the CLI can report a real cache hit.
[Darwin native builds](../../lyren/build/workspace.lyr) always relink.

Each cell gives wall seconds / peak RSS in KiB from zsh time for one
`lyren build //app:main` process. Cold means an absent .work directory.
Filesystem caches were left alone. Generation, extraction, test runs and
checksum checks were outside the timer. Other local probes overlapped
some runs. These are functional observations, too few for speedup claims.

| Members | Cold | Unchanged | Leaf edit | Shared edit | E11 | Restored |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 0.126 / 6576 | 0.088 / 6448 | 0.088 / 6416 | 0.127 / 6656 | 0.116 / 6784 | 0.087 / 5168 |
| 100 | 1.246 / 7072 | 1.207 / 6848 | 1.208 / 6784 | 1.243 / 7040 | 1.235 / 6992 | 1.206 / 6800 |
| 1000 | Fuel, 47.247 / 9904 | — | — | — | — | — |

| Members | Archive bytes | Root bytes | Extracted KiB | .work KiB |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 4643 | 503 | 84 | 8 |
| 100 | 40733 | 3203 | 804 | 8 |
| 1000 | 401633 | 30203 | 8032 | absent |

Allocated storage uses `du -sk` before building and on .work separately.
Each successful build left a 1479-byte main.b0 and a 16-byte key.

### Locating the first limit in lr208c

**821 members built, 822 exhausted fuel.** To reproduce, use those two
values for `n` above. Bisection reused the extracted 1000-member tree
and changed only the root's declared prefix of members. Both roots
matched fresh generator output byte for byte. The existing .work was
retained during bisection, so these are separate from the cold samples.

| Members | Root bytes | Build result | Seconds | Peak KiB |
| ---: | ---: | --- | ---: | ---: |
| 821 | 24833 | Built | 35.839 | 7424 |
| 822 | 24863 | Fuel, exit 1 | 35.832 | 8576 |

This boundary depends on the graph, spellings and packed tools. In a
preliminary variant with leaves named p000, p001 and so on, even
`lyren check .config.lyr` exhausted fuel at 925 members and passed at 924.
The shorter names keep the root readable at all three requested sizes.

At 1000, the native Darwin build of the configuration reader accepted
the root and all 1000 package manifests. The native checker accepted
each of the 996 unrelated libraries and the four reachable sources
concatenated in dependency order. These checks were separate from the
timed packed CLI builds.

The 1000-member cold build exited 1 with `lyren: Fuel` before producing an
artifact. Replaying the 51,269-byte input through
[plan.lyr](../../lyren/build/plan.lyr) alone reproduced Fuel. That historical driver
allowed 5 billion instructions per invocation. The request fits the
planner's 65,534-byte input limit.
For that replay, prefix the root records and each package's records in
member order with `!//app:main\tdev\n` (literal tab and LF). Use the
[manifest reader](../../lyren/build/README.md#inspect-a-manifest) for each
file and feed the result to `lyren exec lyren/build/plan.lyr` at the repo root.
At 10 members the records also matched `lyren pkg list` byte for byte.

Two independent boundary checks help distinguish bad inputs from fuel
exhaustion.

* Try 9, 10, 1000 and 1001 as generator inputs. Only the two middle
  values should produce archives. Also try `010`, a missing LF and a
  second line. Each must exit nonzero with empty stdout.
* In a fresh 10-member tree, append spaces with
  `printf '%32263s' '' >> .config.lyr`. Verify 32767 bytes with
  `wc -c .config.lyr` and run `lyren build //app:main`. This succeeded.
  Append one LF with `printf '\n' >> .config.lyr` and repeat. At 32768
  bytes the build exited 1 with C1.
