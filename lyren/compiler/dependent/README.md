# Dependent checking in Lyren

From the repository root using a packed driver, pass `--dependent` for files in the full-dialect [test package](../../../tests/dependent/.config.lyr). See the [examples](../examples/README.md):

```text
lyr check --dependent tests/dependent/identity.lyr
lyr --ai check --dependent tests/dependent/substitution.lyr
lyr check --dependent tests/dependent/overloads.lyr
lyr test //editor:overloads
lyr build //compiler:dependent
```

The first three check silently (exit `0`); `//editor:overloads` tests overload/grammar selection; the last builds the [standalone checker](#build-the-standalone-checker) shared by CLI and LSP.

## Build the standalone checker

`lyr build //compiler:dependent` emits B0. On Apple silicon, lower and link with [Mac workspace tools](../../build/native_darwin.md#build-a-mac-program) on `PATH`:

```text
sdk=$(xcrun --sdk macosx --show-sdk-path)
mkdir -p .work/bin
lyr build //compiler:dependent
darwin_arm64 <.work/dev/compiler/dependent.b0 >.work/bin/dependent.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o .work/bin/dependent .work/bin/dependent.o
export PATH="$PWD/.work/bin:$PATH"
```

`dependent` reads one unit on stdin, exits `0` silently on success, or prints `E<code>@<offset>` (e.g. `E38@6496`) and exits `1`.

## Checker source order

[compiler/.config.lyr](../.config.lyr) assembles `//compiler:dependent_core` in this order (all share one arena; pass in this order to [join.sh](../../../.x/join.sh) for manual builds):

1. [arena.lyr](arena.lyr): registers, first error, records. [memos.lyr](memos.lyr): what the kernel remembers.
2. [syntax.lyr](syntax.lyr): lexer, parser, natural numbers (imports [steps.lyr](../steps.lyr) for blocks). [arms.lyr](arms.lyr): lists of clauses with patterns.
3. [trust.lyr](trust.lyr) (assumptions), [ledger.lyr](ledger.lyr) ([dependency replay](trusted.md#cross-checking-dependencies)), [terms.lyr](terms.lyr) (resolution, types, levels, implicit extraction), [faces.lyr](faces.lyr) ([dimensions](faces.md#terms-and-faces)).
4. [substitution.lyr](substitution.lyr): binder instantiation, reduction, conversion (neutral-identity keys; fresh key per binder opening).
5. [rows.lyr](rows.lyr) ([effects](rows.md)), [arithmetic.lyr](arithmetic.lyr)/[monomials.lyr](monomials.lyr)/[factor_keys.lyr](factor_keys.lyr)/[products.lyr](products.lyr) ([naturals](numbers.md)), [composition.lyr](composition.lyr) ([boxes](paths.md#composition)), [transport.lyr](transport.lyr) ([transport](paths.md#transport)), [glue.lyr](glue.lyr) ([glued types](paths.md#equal-types)), then [kernel.lyr](kernel.lyr), [kernel_paths.lyr](kernel_paths.lyr), [kernel_sums.lyr](kernel_sums.lyr), [higher.lyr](higher.lyr), [kernel_glue.lyr](kernel_glue.lyr), [kernel_ends.lyr](kernel_ends.lyr), [kernel_names.lyr](kernel_names.lyr), [kernel_uses.lyr](kernel_uses.lyr), [kernel_calls.lyr](kernel_calls.lyr) ([delayed calls](trusted.md#delayed-unfolding)), [projections.lyr](projections.lyr) ([dependent projections](trusted.md#dependent-projections)).
6. [uses.lyr](uses.lyr) (usage counts), [numbers.lyr](numbers.lyr) ([naturals/orders](numbers.md)), [paths.lyr](paths.lyr) (`x = y`, [path/refl/points/elim](paths.md)), [univalence.lyr](univalence.lyr) ([`ua`/`glue`/`unglue`](paths.md#equal-types)).
7. [modules.lyr](modules.lyr) ([imports](modules.md)), [pairs.lyr](pairs.lyr) ([dependent pairs](pairs.md)), [sums.lyr](sums.lyr) ([sums/induction](sums.md)), [nested.lyr](nested.lyr)/[nested_squares.lyr](nested_squares.lyr)/[nested_maps.lyr](nested_maps.lyr)/[nested_inductions.lyr](nested_inductions.lyr) ([nested types](sums.md#nested-types)), [groups.lyr](groups.lyr) (dependency order).
8. `written_rows.lyr`, [check.lyr](check.lyr) (clause selection, term checking), [trial_digits.lyr](trial_digits.lyr) (numeric indices), [solutions.lyr](solutions.lyr) (matching), [indices.lyr](indices.lyr) (combining index constraints), [evidence.lyr](evidence.lyr), then the [searches for proofs](search.md) with [number_lemmas.lyr](number_lemmas.lyr), [omega.lyr](omega.lyr), [patterns.lyr](patterns.lyr), [simp.lyr](simp.lyr) and [grind.lyr](grind.lyr) (with [constructors.lyr](constructors.lyr), [classes.lyr](classes.lyr), [witnesses.lyr](witnesses.lyr), [triggers.lyr](triggers.lyr), [known.lyr](known.lyr), [ring_laws.lyr](ring_laws.lyr), [ring_sums.lyr](ring_sums.lyr), [rings.lyr](rings.lyr), [merges.lyr](merges.lyr)), [clauses with patterns](matches.md) ([descents.lyr](descents.lyr), [histories.lyr](histories.lyr), [shapes.lyr](shapes.lyr), [cases.lyr](cases.lyr), [splits.lyr](splits.lyr), [matches.lyr](matches.lyr)), `payloads.lyr`, [implicits.lyr](implicits.lyr).
9. [signatures.lyr](signatures.lyr): declaration signatures.
10. [declarations.lyr](declarations.lyr): top-level check + kernel submission (both overload arms).
11. [facts.lyr](facts.lyr): occurrence iteration, request reading, standalone trap (solver's kernel adapter stops before this file, joining `arena.lyr`..`declarations.lyr` with [solver/](solver/)).

Additional entry points (`//compiler:display` = `display_rows.lyr` + [display.lyr](display.lyr); cubical [systems](faces.md#systems) are not yet linked):
* Standalone: `+` [main.lyr](main.lyr). Specialization: `+ specialize.lyr`, `specialize_main.lyr` ([specialize.md](specialize.md)).
* [Editor](../../lsp/README.md): [dialect.lyr](dialect.lyr) router; renderer (`common.lyr`, `response.lyr`, checker, `display.lyr`, `render.lyr`); overload test (`dialect.lyr`, checker, `overload_tests.lyr`); [goal reporter](goals.md) (`dialect.lyr`, checker, `display.lyr`, `goals.lyr`, `goals_main.lyr`); [proof requests](requests.md) (checker, `display.lyr`, `requests.lyr`).
* Packaged [CLI entry](executable.lyr): `dialect.lyr`, checker, `display.lyr`, [export.lyr](export.lyr), `specialize.lyr`, plus its own rejection/expanded-preview printers. Single request byte + raw source: `A` (auto dialect), `D` (force dependent), `T` (occurrences -> `D` + TSV), `X` (dependent + expanded preview with inferred `@ 0`), `LF` (specialization -> S0 program; workspace separator supplies LF at offset 0), `L` ([assumption audit](modules.md#assumption-audits)), `E` ([terms/claims export](export.md)), `P` (private progress: `<offset>\n` per group then reply), `S` (delegates to S0).

Because combined units exceed plain C0's 33,097-token limit, `lyr build` uses the [wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens) (byte-identical to plain C0 when both read a unit). Internal helpers are curried (`level b 0 0`), keep `: u32` where C0 requires it (`E28`), read record tags via `tag_of b term` (`0.23–0.24 s` vs `0.22 s` for 13 wraps on `darwin-01`) and inner bytes via `get`, while `facts.next`, `origin_of`, `print_slice`, `report_error`, `display_type`, and `type_fields` keep single-product inputs for the editor. Standalone errors print `E<code>@<offset>\n` (0-based byte offset) and `write 256` to trap; `--ai check` emits one JSON object per diagnostic.

## Selecting a grammar

After [dialect selection](../../build/commands.md#dialects), S0-routed files run [dialect.lyr](dialect.lyr) (`--dependent` bypasses it; `.config.lyr` uses [config front end](../build/)). The scanner skips comments, escaped quotes, and whitespace:

* **Dependent markers**: ranked `type`, `: level`, `: nat`, `: usage`, `∀ (`/`forall (`, Greek letters in names, `@`, braces, `:= opaque` before a clause. S0 bindings of `level`/`nat`/`usage` (including forward refs, e.g. [contracts.lyr](../../.x/spec/contracts.lyr)) keep all three annotations in S0; untyped `type` param (`| b type x -> x`) binds `type`; ranked `: type 0` still forces dependent ([s0_names.lyr](../../../tests/dependent/s0_names.lyr)).
* **S0 markers** (without stronger dependent marker): literal patterns, wildcards (lone `_` even in `(_ : u32)`, unlike `_input`), untyped arms, strings, commas, semicolons, arithmetic, multi-step [blocks](../../.x/spec/s0/blocks.md) (via [steps.lyr](../steps.lyr)), forward applications before later declarations, and first calls to `size`/`alloc` (shadowed by params like `(next x : u32)`). First-occurrence tracking probes `<= 16` slots per exact spelling (`384` bytes below `512` source bytes, else `6,144`, plus `1,036` for open blocks; no scope resolution).

Grammar choice applies to the whole unit (no mixing S0 arithmetic/execution with dependent terms). `lyr types`/hover publish only when all declarations pass ([proof.lyr](../../../tests/dependent/proof.lyr), [reject/proof.lyr](../../../tests/dependent/reject/proof.lyr), [reject/result.lyr](../../../tests/dependent/reject/result.lyr)). Proof [primitives](paths.md): path types, `refl`, [points](paths.md#points-of-a-path), `elim`, and [natural orders](numbers.md) with proof sums/products.

## Grammar

```text
unit        = declaration*
declaration = import | "let" ["{" path "}"] binding ":=" initializer
binding     = name [":" (expr | "level")] | "{" name ":" expr "}"
import      = "let" "env." path [".(" name ("," name)* ")"]
path        = name ("." name)*
initializer = "axiom" | ["opaque"] expr | sum | "|" group+ ":" result "->" sum
sum         = "(" alternative+ ")"
alternative = "|" name implicit* [atom] [":" pipeline]
clause      = "|" (group+ [":" result] | name+) "->" expr
group       = "(" binder+ ":" (expr | "level") ")" | implicit
implicit    = "{" binder+ ":" (expr | "level") "}"
binder      = name ["@" quantity]
quantity    = "0" | "1" | name | "(" quantity ")"
match       = "match" expr "with" row*
row         = "|" pattern+ "->" expr
pattern     = name | "_" | decimal | "true" | "false" | name pattern
            | name "+" decimal | "(" pattern ("," pattern)* ")" | "{" name ":=" pattern "}"
expr        = clause [clause] | row+ | match | ["∀"] group+ "->" codomain | pipeline ["->" codomain]
result      = ["∀"] group+ "->" result | pipeline
pipeline    = join ("|>" join)*
join        = meet ("∨" meet)*
meet        = comparison ("∧" comparison)*
comparison  = total [("=" | "≤" | "<" | "≥" | ">") total]
total       = product ("+" product)*
product     = negation ("*" negation)*
negation    = "¬" negation | application
application = atom argument*
argument    = atom | "{" name ":=" expr "}" | "{" clause "}"
atom        = name | decimal | "true" | "false" | "u32" | "bool"
            | "type" rank | "(" expr ")" | rank | pair | atom "." ("0" | "1" | name)
pair        = "(" component ("," component)+ [","] ")"
component   = [name (":" | ":=")] expr
rank        = decimal | name | "max" rank rank | "(" rank ("+" decimal)* ")"
name        = [a-zα-ω_][a-zα-ω0-9_]*
decimal     = [0-9]+
```

* Names allow [Greek](implicits.md#levels-without-a-binder) `α..ω`; otherwise non-NUL ASCII. `//` comments end at LF/CRLF/CR. Aliases: `forall`=`∀`, `→`=`->`, `!`/`&&`/`||`=`¬`/`∧`/`∨` ([dimensions](paths.md#points-of-a-path)), `<=`/`>=`=`≤`/`≥` ([naturals](numbers.md) and [order proofs](../../.x/spec/12-kernel.md#proofs-of-orders)); `{ clause }` writes a path's line of types. `∃` is unsupported (`E30`); keywords (`type`, `level`, `max`, `bool`, `u32`, `true`, `false`, `let`, `match`, `with`) and lone `_` name nothing. `_` is a [pattern](matches.md#patterns).
* `x |> f a` = `f a x`; application/pipes associate left, arrows right. Parenthesize arrow results (`: (a -> a) -> f`). Codomains may end in an [effect row](rows.md) (`u32 / log`). Levels use `type (max u (v + 1))` (`: level` alias allows bare `u + 1`).
* Clause bodies and `:=` values support S0-style [blocks](../../.x/spec/s0/blocks.md) (single expression; continuation lines stand further right or start with `|`, `|>`, or a closer; misaligned lines give `E65`; type arrows open no block).

## Checking rules

For a circular reference (`E32`), the CLI and editor report a dependency
cycle at the closing use. The declaration must be the one being checked
or [waiting on it](groups.lyr). A reference to a constructor before it
is available gets a declaration order hint. A missing name keeps the
spelling hint. Only progress mode (`P`) adds ` (dependency cycle).` or
` (pending constructor).` to the verdict.

For a duplicate input (`E33`), the CLI and editor point to the repeated name
and give the first declaration's one-based index in the same input list.
Count written inputs, including unnamed arrows and explicit braces. Skip
implicit arguments inserted by the checker. For [pair labels](pairs.md),
count from the first consecutive labeled component, including the final
label in the check. A bare component ends the group. For a repeated top-level
declaration or constructor the CLI and editor give the distance in lines
to the first binding. See the [replay cases](../../../tests/compiler/evidence/replay.lyr).

* **Order & transparency**: top level parses whole first (forward refs allowed; declarations shadow built-ins everywhere) and checks/submits in dependency order. Definitions are transparent (unless [opaque](#opaque-definitions)) and nonrecursive; only [sums](sums.md#groups) and functions by [clauses with patterns](matches.md#recursion) allow recursion (other cycles report `E32` on the closing use). Params may shadow definitions; duplicate binders/top-level names report `E33`. Errors reject only their declaration (reporting earliest error in text; dependent uses and post-parse-error unknown names are suppressed; `E39` reports at parse site, declaration name, or end of file).
* **Levels & literals**: leading `level` params form a prenex schema ([09-types](../../.x/spec/09-types.md#levels-and-dependent-terms); ordinary Pis cannot quantify over or return schemas). Numerals against `nat` keep exact value (`4294967296 : nat`); unconstrained numerals default to `u32` if `<= 4294967295` (despite [14-data](../../.x/spec/14-data.md#literal-elaboration)), else `nat`, and never wrap (`E70` at `u32`). Suffixes like `42u32` give `E31`. `type u : type (u + 1)`, `u32`/`bool : type 0`; Pis take `max` of domain/codomain levels (canonicalized: subsumed terms dropped, `(max u v) + 1 = max (u + 1) (v + 1)`, constant first then binder order). Universes are non-cumulative (`id 0 (type 0)` and `id 1 u32` fail).
* **Checking & eta**: arguments check against domains and substitute with freshening; Pi conversion uses a shared fresh var, and clauses use [function eta](../../.x/spec/12-kernel.md#eta-for-functions). Untyped clause params inherit types/usages/levels/dimensions from expected function/path types (else `E36`; `E38` at mismatched body; bare names without `->` start a [sum](sums.md)). A written type that differs from the expected input is `E37` at that type, before the body is checked, for an argument and below a signature alike. Clauses skip unbound [implicit inputs](implicits.md) (in braces) while keeping them in scope and checking their [usage](#usage-annotations) (`E49` at next clause input).

```lyren
let env.core.bool.(bool, false)
let env.core.num.(u32)
let env.core.universe.(level, type)

let first : ∀ (u : level) (a b : type u) -> a -> b -> a :=
  | u a b x y -> x

let select := first 1 (type 0) (type 0) bool

let flag : select u32 := false

let family : u32 -> type 0 :=
  | n -> bool

let use : ∀ (p : u32 -> type 0) (n : u32) -> p n -> p n :=
  | p n x -> x

let result : bool := use family 3 flag
```

* **Theorems & axioms**: propositions are types (`type u`; no `prop`) and proofs are terms (see [deductions.lyr](../../.x/tests/evidence/relations/deductions.lyr) for `symmetric`/`transitive`/`euclidean` on implication and Leibniz equality; wrong argument -> `E37`, wrong body -> `E38`, unbound name -> `E32`; `elim` gives induction on [sums](sums.md) and [`nat`](numbers.md); `∀` inputs require types). Bodyless `axiom` declarations are neutral and admitted only under [assumption audits](modules.md#assumption-audits).

## Opaque definitions

`opaque` before a body [hides its unfolding](../../.x/spec/12-kernel.md#opaque-definitions) during conversion (`idle 4 : u32`, but `refl` cannot prove `idle 4 = 4`). Unused inputs in the body still count as used in the type. On [bounds.lyr](../examples/dependent/bounds.lyr) (aarch64 macOS): all open = `334 M` instructions, `trans`/`cong` open & laws opaque = `138 M`, all opaque = `92 M`. With an explicit signature/result type, `lyr check` reads the statement first, sends the proof to the kernel immediately, and reclaims its proof records (60 seven-step [equations](../../std/proof/README.md#proofs-about-paths) take `0.7 s` vs. `20 B` instructions for 2 open ones). If any declaration fails to parse or duplicates a name, proofs still check for earlier errors with space reuse but stay unmarked and skip the kernel ([theorems.lyr](../../../tests/compiler/evidence/theorems.lyr)). `opaque` rejects sums, levels, and two-clause overloads (`E31`). [Specialize](specialize.md) still runs opaque bodies.

## Usage annotations

[Lyren notation](../../.x/spec/04-typed-clauses.md#usage-annotations) attaches `@ 0`, `@ 1`, or `@ q` (earlier `usage` param; `nat` and `usage` are prelude `type 0`) after each binder name (invalid syntax/prefix `(0 x : nat)` -> `E31`; unknown/later name -> `E32`; non-usage or level binder -> `E48`):

```lyren
let env.core.num.(nat)
let env.core.universe.(usage)

let ignore :=
  | (n @ 0 : nat) -> 7

let forward :=
  | (k @ 0 : nat) -> ignore k

let shared :=
  | {q : usage} (f : ∀ (v @ q : nat) -> nat) (x @ q : nat) -> f x
```

* Uses multiply by context (`0` in types/`@ 0` args, `1` for `@ 1`, `q` for `@ q`, unrestricted otherwise; non-`q*q` products become unrestricted; implicit args count; count only factors between use and binder, see [TYP.USAGE.040–060](../../.x/tests/types/usage/inline.lyr)). Mismatches report `E49` (advising `@ 0` when only passed to unused inputs).
* Usage and braces belong to the binder key (preserved by substitution, compared by conversion). Positional args fill explicit inputs only (implicit `usage` param gives `E36`); clauses split only at explicit inputs with matching prefix usage/braces (`E41`).
* Unannotated clause inputs with zero runtime demand infer `@ 0` (bit 1 of key byte 2; propagates across calls; never inferred on function params, declared signatures, implicit-type/equality-carrier binders; kept on overloads only if both arms infer it; [kernel-checked](trusted.md#inferred-erasure); ignored by conversion; shown only by request `X`). No linear/shared inference or runtime resource checks ([usages.md](../../../tests/compiler/evidence/usages.md#source-counts), [12-kernel](../../.x/spec/12-kernel.md#usage-in-a-normal-form), [acceptance](../../../tests/compiler/evidence/README.md#usage-annotations); [specialize](specialize.md) drops written `@ 0` inputs of `main`).
* **Static selection** ([04-typed-clauses](../../.x/spec/04-typed-clauses.md#checked-subset)): parenthesize anonymous clause args; tag 27 groups 1–2 clauses, tag 28/29 pair checked values/types, and selected occurrences resolve to ordinary functions so specialization needs no runtime dispatch.

## Diagnostics and tests

After source checks succeed, the kernel validates all record references, checks definitions in source order (reconstructing scopes/bodies for reduced calls even if discarded, sharing scopes across consecutive calls), derives `nat` for marked `nat` numerals and `u32` otherwise, and frees scratch before editor/specializer reads. Invalid evidence gives `E38` (at declaration name or offset 0); arena/depth exhaustion gives `E39` (suppressing occurrences/code). See [mutations.md](../../../tests/compiler/evidence/mutations.md) and [trusted.md](trusted.md).

| Code | Meaning |
| --- | --- |
| `30` / `31` | Invalid byte/punctuation / unexpected token or EOF |
| `32` / `33` | Unknown name or non-sum cycle / duplicate declaration or parameter |
| `34` / `35` | Invalid/misplaced level or escaping schema / expected a type |
| `36` | Arg to non-function, unsolved implicit/path level, `path` missing endpoint, `elim` missing motive, pair component missing universe |
| `37` / `38` | Arg/method/pair mismatch, clause input against its expected type or non-pair projection / declared type, result, or `refl` mismatch |
| `39` | Source, arena, cache-round, or recursion depth limit |
| `40`–`44` | Overlapping clauses (`40`), non-disjoint heads (`41`), missing input/fn domain (`42`), no matching candidate (`43`), arity mismatch (`44`) |
| `48` / `49` | Bad usage annotation (or on level) / usage mismatch in body |
| `58` / `65` / `70` | Non-strictly-positive sum or refused [nested type](sums.md#nested-types) / misaligned block line / numeral `> 4294967295` at `u32` |
| `71` / `72` / `78` | [`omega` / `simp` / `grind`](search.md) cannot prove the goal |
| `73` / `74` | [Clauses](matches.md#patterns) miss a value / a clause takes nothing that the earlier ones leave |
| `75` | [Recursive call](matches.md#recursion) without a smaller argument |
| `76` / `77` | Pattern of another type or for [no value](matches.md#indices) / value that clauses cannot take apart |

* **Tests**: [diagnostics.lyr](../../build/tests/diagnostics.lyr) (5 [examples](../../../tests/dependent/) + 17 rejects in human/JSON), [check.lyr](../../build/tests/check.lyr) (native packages, LSP edits), [level replay](../../../tests/compiler/levels/README.md) ([ch. 11 cases](../../.x/tests/types/levels/README.md)).
* **Limits & budgets**: source `<= 65,535` bytes (`1,048,575` with [accepted modules](modules.md#checked-once) or with a [policy](modules.md#audit-request)); arena of `lyr check` `32,000,000` bytes (`1,596,000` records), of the [goal reporter](goals.md), the editor and [batches](requests.md) `3,904,136` bytes (`191,557` records), both with `1,024` global buckets; CLI asks `64 MiB` (`320 B` B0 steps, reporting `E39` at last `P`-reported declaration); `P`/`L`/`E` name the specific `E39` cause (parser nesting `<= 200` / `99` parens, call-depth reserve `< 40` per [nested-calls](../../.x/spec/s0/nested-calls.md), kernel stack/records, cache rounds in [specialize.md](specialize.md#sharing-during-checking)), while raw `D`/`T`/[batch](requests.md) stay plain. `nat`/levels are unbounded (base-`10^9` limbs above `10^9`). [Shared domains](trusted.md#comparing-two-binders) keep repeated `a -> ... -> a` types small under `twice`. The [steps of an induction](specialize.md#steps-of-an-induction) give their records back, so the budget limits them and not the arena. A chain with a different result can still [exhaust the arena](../../../tests/dependent/goals/full_arena.lyr). Display truncates at 32 nodes (locating hidden diffs by depth into inputs/[first components](pairs.md#finding-a-hidden-difference)).
* **Omissions**: auto-generalizes unbound 1-letter level names in signatures/single-clause types and free type letters in unnamed arrows ([implicits.md](implicits.md#levels-without-a-binder)); omits bare `type` inference, non-zero usage inference, path eta, local `let`, guards, scripts of tactics (only [`omega`, `simp` and `grind`](search.md)), mutual and [other recursion](matches.md#recursion), value arithmetic, and non-[scalar](specialize.md) codegen.
