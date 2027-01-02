# Share B0 builds between workspaces

The [workspace driver](README.md#native-workspace-driver) can reuse B0 binaries and suites
across checkouts (experimental, off by default) via an absolute shared directory or an
[HTTP store](#http-store) (only HTTP makes network requests). **Trust every writer like
the compiler**. Checksums detect corruption. A malicious writer can still supply code.
Keep a personal directory private. In CI, enforce read-only access for consumers
and allow only trusted jobs to write.

## Set a directory once

Run these commands outside or inside a workspace. Only enable sharing
for builds you trust with the same store.

```sh
lyr cache set --user read-write "$HOME/.cache/lyren/build"
lyr cache show --user
```

Run `lyr build` as usual in each workspace or linked Git worktree.
The driver checks local products first. Each checkout keeps its own
`.work`. The store holds one file per [action digest](#action-key-and-directory-format),
for example `~/.cache/lyren/build/<64 hex digits>`. Two builds of the
same target with different inputs can coexist. The directory flags and
the [user setting](../.x/spec/34-artifacts.md#a-shared-build-cache-for-one-user)
use exactly the same entries.

- Use `read-only` to restore from an existing directory without publishing.
  Only `read-write` can create a missing directory, with mode `0700`.
- An explicit shared cache flag replaces the saved choice for that command.
  Use `lyr --no-shared-cache build` for a local build.
- Run `lyr cache unset --user` to stop sharing. It leaves existing entries intact.

The [driver](user_cache.lyr) saves a private file at
`$XDG_CONFIG_HOME/lyren/shared-cache` (default `~/.config/lyren/shared-cache`).
Use an absolute local path with trusted parents, outside trees with
`.git` or `.config.lyr`. A missing preference leaves sharing off. If a
saved setting becomes unusable, the driver warns and continues locally.
HTTP stores always require an explicit flag.

## Try two checkouts

From the repository root after `./x boot`, try two clean copies of the
[package fixture](tests/packages/) with a temporary configuration.

```sh
(
  set -e
  lyr=$(cat .work/boot-path)
  work=$(mktemp -d)
  export XDG_CONFIG_HOME="$work/config"
  cp -R lyren/build/tests/packages "$work/first"
  cp -R lyren/build/tests/packages "$work/second"
  "$lyr" cache set --user read-write "$work/store"
  (cd "$work/first" && "$lyr" build //app:run)
  (cd "$work/second" && "$lyr" build //app:run)
  cmp "$work/first/.work/dev/app/run.b0" "$work/second/.work/dev/app/run.b0"
  (cd "$work/second" && "$lyr" build //app:run)
  "$lyr" cache unset --user
)
```

Expect `Built`, `Restored` (`"build":"hit","through":"shared"` under `--ai`), and `Reused`.
Shared flags follow `--ai`/`--linked`/`--cache SIZE` and precede `build`/`test`/`run`.
Only newly compiled images publish; local hits never write.

## HTTP store

Pass `https://HOST[:PORT]` (or `http://127.0.0.1:PORT` for
[local tests](tests/README.md#replay-an-http-cache-on-macos), optional trailing `/`, DNS or
IPv4 only; no path/credentials/query/fragment) to `--write-shared-cache` or
`--shared-cache` ([http_cache.lyr](http_cache.lyr)). Protect writes externally (no auth or
signatures). Lowercase SHA-256 hex endpoints:

| Path | Bytes |
| --- | --- |
| `/lyren-b0-v1/ac/A` | `64`B action digest `A` + `64`B blob digest `B` (no LF) |
| `/lyren-b0-v1/cas/B` | Raw B0 image with digest `B` (`1` B–`16` MiB) |

Local exact hits and valid [consumer comparisons](body_keys.lyr) skip HTTP. Otherwise
[http.lyr](native/tools/http.lyr) hashes inputs for `A`, fetches `ac/A`, and verifies `A`
and `B`'s hex spelling, then checks a [lane-local copy](#repeated-blobs-in-one-build) and
the previous target B0 against `B` before fetching `cas/B` (all three report `Restored`
and install under the new local key; neither local candidate is trusted without an index
match). Server returns `200` on GET hit, `404` on miss, `200`/`201`/`204` on idempotent
PUT (writer uploads `cas/B` before `ac/A`).

Adapter uses `/usr/bin/curl` (`1` s connect, `3` s total per request, no redirects);
failures/invalid replies fall back to local builds and non-404 errors suppress publishing.
Only digests and B0 images (which may contain program literals) leave the host.

## Batch reads

Experimental read-only batching (`lyr --batch-shared-cache https://cache.example build --jobs 4`)
groups unresolved actions across `2`–`16` active lanes in unlabeled builds
([lanes.lyr](../cli/lanes.lyr); workers park outside locks; once the last target starts,
finished workers overlap with the final index request; single-target commands use ordinary
lookups).

Each parked worker writes framed input to an anonymous file; the parent runs
[digest.lyr](native/tools/digest.lyr) once over distinct `/dev/fd/N` args and requires
exact exit `0`, empty stderr, and ordered lowercase digests (any failure falls back to
local compilation; checking existing local B0s still uses op `52`).
- Single action uses `ac/A`; `2`–`16` use `GET /lyren-b0-v1/batch?actions=A1,...,An` ->
  `200` with concatenated `128`B `A || B` rows in any order (omit misses; empty valid;
  zero or duplicate matches force local build).
- Parent reuses its last verified `<= 16` KiB image immediately; otherwise workers check
  their prior file, identical `B`s in one group share one checked download (capped at `64`
  MiB parent record file), and singletons download in parallel.
- `2`–`4` cold workers may request [inline images](native/tools/README.md#inline-images)
  or share one sequential curl client for distinct blob GETs (`<= 8` MiB shares one hash
  process; larger hashes in parallel; failed transfer/provider drops group without retry;
  per-digest mismatch drops only that image).
- Per-digest tracking dispatches each blob as soon as all workers considering it decide or
  exit (parent fetches synchronously). See [loopback fixture](tests/cache_batch.md).

## Action key and directory format

[shared_cache.lyr](shared_cache.lyr) handles S0 `B`/`T` targets: `A = SHA-256("lyren-b0-v1\0" || len_u32_le(label) || label || product_inputs)`
where [product inputs](body_keys.lyr) include plan, framed sources, tool IDs, and for
mixed targets Lyren sources + [translation tools](written.lyr).

Shared directories require an absolute path with trusted parents, atomic rename, and mode
`0600` files: file `A` holds `64`-byte lowercase hex `SHA-256(A_ascii || B0)` followed by
raw B0 (`<= 16` MiB), written via private temp file + close + rename. Readers verify
before taking the local lock; corrupt/oversized entries count as misses; write errors do
not fail builds. Outside `--cache` budget (operator manages retention; no timeout;
bootstrap hash adapter forks per hash). Directories also share
[Coda modules and S0 reports](shared_results.md); see [tests/shared.lyr](tests/shared.lyr)
and [artifact contract](../.x/spec/34-artifacts.md).

## What a cache hit must establish

Verify with `lyr check --dependent tests/dependent/{shared_cache,cache_batch,cache_inline}.lyr`.
`restore` proves a hit equals a clean build given: (1) trusted producer on the action-key
snapshot; (2) equal keys imply equal outcomes (`from_observations` over all
[build observations](../.x/spec/33-build.md#planning-and-execution)); (3) digest binding
for the specific pair.

| Model | Theorems and guarantees |
| --- | --- |
| [shared_cache.lyr](../../tests/dependent/shared_cache.lyr) | `gate` & `transparent` (`any_delivery`): checked reply sequences preserve generation and clean outcome; `transfer_local`/`delta_safe`/`no_request`/`full_request`/`blob_safe`: local consumer reuse and local-copy checks never make spurious requests or accept bad evidence; `exact_step`/`lane_safe`/`blob_lane_safe` (`two_steps`): lane candidate state affects GET count only, never keys/generations/results; `shared_body` & `stream_safe`: shared payload and sliced responses require per-slice evidence (negative control in [tests/shared.lyr](tests/shared.lyr) fails) |
| [cache_batch.lyr](../../tests/dependent/cache_batch.lyr) | `order_safe`: row swaps preserve per-action choice (rejects duplicate conflicts); `dispatch_safe`/`dispatch_ready`: per-digest dispatch matches final recipients; `last_batch_safe`/`last_keys`: final batch matches post-exit wait using [last-target start bit](../cli/lanes.lyr); `queries_safe`: worker hashing matches op `52` (dropping failure mark fails negative control); `named_safe`/`named_ready`: grouped `/dev/fd` hashing equals individual hashing ([provider replay](tests/cache_batch.md#check-the-local-hash-provider)); `frames_safe`/`frames_ready`: checked frames in request order |

Out of scope of proofs: [body analysis](../compiler/body_key.lyr), driver, IPC, HTTP
parser, hash provider, producer auth, atomic storage, and revocation (restored images get
ordinary local keys; revoking needs generation/policy checks under the install lock).

## One source capture per action

[workspace.lyr](workspace.lyr) captures framed S0 sources, joined Lyren modules,
and file maps once per action for keying; on miss, [written.lyr](written.lyr) lowers from
that captured text without re-reading disk. `publish_pinned` in
[shared_cache.lyr](../../tests/dependent/shared_cache.lyr) binds publication to one
snapshot (two reads [cannot prove it](../../tests/dependent/reject/shared_cache.lyr);
[tests/shared.lyr](tests/shared.lyr) mutates a transitive import mid-build and checks `H`
then `J`). Discovery, planning, negative lookups, and revocation still need a shared
generation check.

## Benchmarks (Apple M5, macOS 26.6.2, 28 December 2026)

All runs below verified every `.work/dev/**/*.b0` image against clean builds. Loopback
HTTP tests used macOS `httpd 2.4.67` (single-process), `curl 8.7.1`, and
[cache_httpd.conf](tests/cache_httpd.conf) / [cache_batch.md](tests/cache_batch.md)
(local loopback only; remote TLS/WAN latency remains unmeasured).

### Whole workspace replay (95 targets, 4 jobs, 7 alternating runs)

- **Shared directory** (`7c6dfca98`; seed `1.484` s, `95` files, `16,007,580` B):
  Built median `1.105` s (`1.070`–`1.499`), Restored `0.792` s (`0.759`–`0.951`), Reused
  `0.153` s (`0.145`–`0.208`).
- **HTTP loopback** (`5ba725290`; seed `2.259` s, `190` GETs/restore, `0` warm; separate
  helper per hash+GET median `1.537` s): Built median `1.437` s (`1.220`–`2.018`),
  Restored `1.407` s (`1.248`–`1.538`), Reused `0.211` s (`0.162`–`0.268`).

### Incremental HTTP lookups

Tracks [#3948](https://github.com/lyren-lang/lyren/issues/3948): `04912ea95` vs.
`delta_safe` (21 alternating pairs/row = 9 + 12, p95 = 20th value; 3-consumer overlay
[packages](tests/packages/) + [writes](tests/writes/) from
[workspace.md](../../.x/bench/workspace.md#rebuilds-after-library-edits) at `--jobs 1` for
first 7 rows, plus 9 copies `othera`–`otheri` at `--jobs 4` for last 2; edits in
`shared/constant.lyr` `3735928559`->`3735928558` / `n+1`->`n+2` / `n+7`, `app/direct.lyr`
`answer 0`->`answer 0 + 1`, facade `extra : u32 -> u32`):

| Edit | GETs | Bytes | Median ms | p95 ms |
| --- | ---: | ---: | ---: | ---: |
| Warm, unchanged | `0 -> 0` | `0 -> 0` | `58 -> 56` | `74 -> 62` |
| No local products | `6 -> 6` | `4,346 -> 4,346` | `121 -> 123` | `138 -> 152` |
| Unused body (`21/21` faster) | `6 -> 0` | `4,346 -> 0` | `120 -> 92` | `146 -> 102` |
| One leaf | `2 -> 2` | `1,477 -> 1,477` | `75 -> 78` | `92 -> 100` |
| Two callers of three | `6 -> 4` | `4,346 -> 2,934` | `119 -> 141` | `142 -> 164` |
| New public name | `4 -> 2` | `2,879 -> 256` | `98 -> 108` | `107 -> 127` |
| Two callers, index misses | `3 -> 2` | `708 -> 472` | `128 -> 117` | `176 -> 132` |
| Two callers of twelve (`17/21` faster) | `24 -> 4` | `17,054 -> 2,934` | `161 -> 133` | `220 -> 226` |
| New public name, twelve programs | `22 -> 11` | `15,587 -> 1,408` | `149 -> 169` | `177 -> 231` |

When most consumers miss, pre-checking both versions can cost more on loopback (copies up
to `16` MiB candidate/lookup). Separate 95-target `--jobs 4` check: `190` GETs cold -> `0`
warm -> `1` miss editing `65`->`67` in [example.lyr](../compiler/examples/example.lyr) ->
`2` GETs on revert -> `1` index GET on identical comment -> `0` warm.

Checking the current consumer first (`current_first`, `no_spans`,
[consumer proof](tests/cache_inline.md#reuse-after-an-unused-body-edit)) vs. `09a49e016`
(21 pairs, 4 jobs; first two rows drop unused fn and use `direct` + `directa`–`directk`):
12 callers hits `24` GETs / `17,604` B: `196 -> 173` ms (p95 `222 -> 193`, `18/21`); 12
misses `12` / `2,832` B: `147 -> 129` ms (`178 -> 179`, `15/21`); 2 of 12 `4` / `2,934` B:
`114 -> 119` ms (`121 -> 140`, `6/21`); new public `11` / `1,408` B: `145 -> 152` ms
(`172 -> 166`, `5/21`).

### Repeated blobs in one build

Each [lane](../cli/lanes.lyr) keeps one private slot ([http_cache.lyr](http_cache.lyr))
for its latest verified HTTP hit (`<= 16` KiB). `c84a76bb2` vs. `lane_safe` (31 pairs,
p95 = 30th, 4 jobs, 12 `direct` copies):

| Case | GETs | Bytes | Median ms | p95 ms | Faster |
| --- | ---: | ---: | ---: | ---: | ---: |
| Twelve callers, hits | `24 -> 16` | `17,604 -> 6,892` | `161 -> 143` | `196 -> 170` | `29/31` |
| Twelve callers, index misses | `12` | `2,832` | `128 -> 128` | `151 -> 149` | `15/31` |
| Cold, repeated image | `24 -> 16` | `17,604 -> 6,892` | `139 -> 123` | `155 -> 166` | `25/31` |
| Warm, unchanged | `0` | `0` | `59 -> 61` | `79 -> 78` | `6/31` |

95-target cold restore stayed `190` GETs.

### Batch reads, per-digest wait, and final batch

- **`--shared-cache` vs. `--batch-shared-cache`** (21 pairs, 4 jobs, CGI
  [cache_batch.md](tests/cache_batch.md)): 12 hits `16 -> 4` GETs (`6,892 -> 2,875` B),
  `148 -> 155` ms (p95 `187 -> 288`, `5/21`); 12 misses `12 -> 3` (`2,832 -> 0` B),
  `131 -> 151` ms (`162 -> 184`, `2/21`); cold repeated `16 -> 4`, `130 -> 137` ms
  (`172 -> 203`, `5/21`); warm `0`, `59 -> 63` ms (`97 -> 94`, `9/21`). 95-target used
  `24` index + `95` blob = `119` GETs (down from `190`). With `25` ms sleep/curl (15 pairs):
  `259 -> 274` ms hits, `213 -> 241` misses, `247 -> 259` cold.
- **Per-digest scheduler** (`830cc65ae` vs. per-digest, batch mode): 2 consumers + local
  check (`2` GETs, `1,723` B, 21 pairs) `104 -> 95` ms (p95 `175 -> 110`, `18/21`); with
  two `100` ms sleeps (15 pairs) `356 -> 232` ms (`1,356 -> 369`, `15/15`); 12 hits (21p)
  `172 -> 177` ms (`300 -> 306`, `6/21`); 12 misses `164 -> 168` ms (`270 -> 223`, `12/21`);
  cold repeated `149 -> 151` ms (`183 -> 191`, `8/21`); warm `70 -> 68` ms (`92 -> 88`,
  `9/21`); cold 95 targets (7p, `119` GETs, `16,120,800` B) `1,860 -> 2,002` ms
  (`1,981 -> 2,689`, `3/7`). Keep grouping opt-in.
- **Final index batch** (`bec76a90a` vs. last-target check): 1 miss + 2 hits (`4` GETs,
  `2,879` B, 21p) `121 -> 118` ms (`205 -> 150`, `10/21`); with two `100` ms op-58 sleeps
  (15p) `367 -> 259` ms (`846 -> 487`, `15/15`); 12 hits `206 -> 195` (`545 -> 459`, `7/21`);
  12 misses `184 -> 186` (`377 -> 466`, `11/21`); cold repeated `158 -> 166` (`376 -> 412`,
  `11/21`); warm `79 -> 92` (`146 -> 154`, `6/21`); cold 95 targets (7p, `119` GETs)
  `1,807 -> 1,831` ms (`1,964 -> 2,227`, `3/7`). Skipping finishing lanes early raised
  4-target GETs `4 -> 6`.

### Reusing a connection for cold images

`676fe8cc8` vs. grouped transfers on 95-target cold restore (`4` jobs, `119` GETs,
`16,120,800` B, 13 pairs, `TIMEFORMAT='%3R %3U %3S'`): connections `119 -> 48`, cache
helper starts `214 -> 143`, median client CPU `3.963 -> 3.446` s (`13/13`), median elapsed
`1.645 -> 1.635` s (`7/13`, p95 `2.286 -> 2.032` s; earlier 11 pairs `2.230 -> 2.501` s,
`5/11`; serialized-verify prototype `1.622` vs. `1.551` s in 7 pairs). Cuts connections and
process starts; wall-time benefit and remote HTTPS parallelism remain open.

### Computing action keys in workers

`3785e10b6` vs. worker hashing (95-target cold restore, `4` jobs, `119` GETs, `48` conns,
`16,120,800` B, 13 pairs): op `52` starts `95 -> 0`, total helper starts `143 -> 48`,
median client CPU `3.545 -> 3.460` s (`8/13`), median elapsed `1.688 -> 1.705` s (`5/13`,
p95 `2.988 -> 2.515` s). Separate piecewise framing trial: `1.678 -> 1.675` s elapsed, CPU
worse in `10/13` pairs (kept shared framing).

### One hash process per index batch

`a1079ca62` vs. grouped action hashing (95-target cold restore, `4` jobs, `119` GETs,
`16,120,800` B, 13 pairs): action hash processes `95 -> 24` (`23 × 4` + `1 × 3` inputs;
warm adds `0`; [instrumented check](tests/cache_batch.md#check-the-local-hash-provider)
matched all `95` directory keys), median client CPU `3.086 -> 2.935` s (`10/13`), median
elapsed `1.508 -> 1.508` s (`9/13`, p95 `2.763 -> 1.839` s).

### Grouping cold image checks

`2995cc689` vs. `7eae48d0f` (replaying 24 op-59 groups via
[wrapper](tests/cache_batch.md#check-the-local-hash-provider): `95 -> 24` body hash
processes, `119` GETs, `48` conns, `16,120,800` B, `4,940` images verified, `8` MiB
[cutoff](native/tools/README.md)):

| 13 pairs each, 4 jobs | Median client CPU | Median elapsed | Max elapsed | Faster |
| --- | ---: | ---: | ---: | ---: |
| Loopback | `2.917 -> 2.849` s | `1.504 -> 1.499` s | `1.835 -> 1.666` s | `6/13` |
| CGI `+25` ms/index | `3.050 -> 2.930` s | `2.422 -> 2.309` s | `3.292 -> 4.185` s | `7/13` |
