# Rechecking closed evidence

The [kernel](../../../lyren/compiler/dependent/kernel.lyr) refuses evidence damaged after checking ([suite 92](README.md)). [mutations.lyr](../../../lyren/compiler/dependent/tests/mutations.lyr) reads one raw byte, runs a valid check, mutates the graph, rechecks, hides all facts on rejection, and restores the arena cursor. Fourteen `cases` variants exist under `lyren/compiler/dependent/tests/`: [cases.kernel.lyr](../../../lyren/compiler/dependent/tests/cases.kernel.lyr) (`pairs.lyr`, [assumptions.lyr](../../../lyren/compiler/dependent/tests/assumptions.lyr), bytes `0–121` and `190–255`), [cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr) (`sums.lyr`, `groups.lyr`, `functions.lyr`), [cases.records.lyr](../../../lyren/compiler/dependent/tests/cases.records.lyr), [cases.paths.lyr](../../../lyren/compiler/dependent/tests/cases.paths.lyr), [cases.numbers.lyr](../../../lyren/compiler/dependent/tests/cases.numbers.lyr), [cases.orders.lyr](../../../lyren/compiler/dependent/tests/cases.orders.lyr), [cases.transports.lyr](../../../lyren/compiler/dependent/tests/cases.transports.lyr), [cases.compositions.lyr](../../../lyren/compiler/dependent/tests/cases.compositions.lyr), [cases.higher.lyr](../../../lyren/compiler/dependent/tests/cases.higher.lyr), [cases.glue.lyr](../../../lyren/compiler/dependent/tests/cases.glue.lyr) ([glued.md](glued.md)), [cases.lines.lyr](../../../lyren/compiler/dependent/tests/cases.lines.lyr) ([lines of types](glued.md#lines-of-types)), [cases.rows.lyr](../../../lyren/compiler/dependent/tests/cases.rows.lyr) ([rows](../../../lyren/compiler/dependent/rows.md#damaged-evidence)), [cases.uses.lyr](../../../lyren/compiler/dependent/tests/cases.uses.lyr) ([usages.md](usages.md)), and [cases.scopes.lyr](../../../lyren/compiler/dependent/tests/cases.scopes.lyr) ([active scopes](usages.md#active-scope-and-call-arguments), [inferred erasure](usages.md#inferred-erasure), [written quantities](usages.md#written-quantities), [argument bindings](usages.md#argument-bindings), [renaming](usages.md#renaming-under-a-binder), [comparing binders](usages.md#comparing-two-binders), [function eta](usages.md#function-eta)).

## Core kernel and sums (`cases.kernel.lyr`, `cases.sums.lyr`)

All rejections exit `1` with `<CODE>@<OFFSET>` + LF; accepted cases exit `0` with `K`.

| Bytes | Exit & stdout | Evidence |
| --- | --- | --- |
| `0–2`, `13`, `15`, `20`, `23`, `25` | `0, K` | Identity, 2 symbolic levels, indexed witness (`0–2`); subst exposes family redex (`13`); 512 6-param fns ×2 (`15`); ignored arg locally bound (`20`); enclosing level arg (`23`); 5,800 const-`u32` calls (`25`). |
| `3–11`, `16`, `18–19`, `21–22` | `1, E38@4` | Free var/reused binder (`3–4`), bad result index/arg (`5–6`), bad 2nd arm/escaped level/universe (`7–9`), syntax node/cyclic binder (`10–11`), invalid main+unused (`16`), bad ignored arg/free level/free param (`18–19`, `21`), wrong input after `u32` domain (`22`). |
| `12` / `14` / `17`, `24` | `E39` / `E38@39` / `E38@18` | Self-headed app (`12`); app outside head scope (`14`); invalid later unused decl (`17`) or input (`24`). |
| `28`, `30`, `33`, `37–38`, `40`, `43` | `0, K` | Partial 2-level app (`28`), fn subst in head (`30`), reuse binder under pending subst (`33`), rename type/level prefixes (`37–38`), 320 overloads × 5 inputs (`40`), local family witness at 0 (`43`). |
| `26–27`, `29`, `31–32`, `34–36`, `39`, `41–42`, `44–48` | `1, E38@4` | Id arg `0->1` (`26`), changed discarded result (`27`), const -> id (`29`), lost level var (`31`), wrong remaining param (`32`), 2nd arm fields copied (`34`), bad split index (`35–36`, `39`), num as bool (`41`), partial level schema as num (`42`), result index `-> 1` (`44`), bool domain (`45`), num result type (`46`), 100/2,000-input sig mismatch (`47–48`). |
| `49`, `54`, `56`, `59`, `64` | `0, K` | `u32 -> type 0 : type 1` (`49`), distinct shadow id (`54`), const fn at 0 (`56`), `type (u+1)` fn at `type u` (`59`), distinct entries for equal results (`64`). |
| `50–53`, `55`, `57–58`, `60` / `61–63` | `E38@4` / `E38@30` | `u32 -> type 0 : type 0` (`50`), param `-> 0` (`51`), reused value/level id (`52–53`), parsed name as level (`55`), `0 -> bool`/free var (`57–58`), `type 0` before `u := 0` (`60`); 2nd call bool/shared entry/inner->outer result (`61–63`). |
| `65–74` | `1, E38@0` | Obligation-record tampering: hide call as subst/in unused/before decl (`65–67`), clear result link + hide (`68`), global -> local (`69–70`), call -> decl (`71`), clear nested call/global reg (`72–73`), orphan call (`74`). |
| `75`, `77–78`, `80` / `76`, `79`, `81–82` | `0, K` / `1, E38@4` | Full-arena `4,294,967,295` (`75`), bools (`77–78`), `4,294,967,296 : nat` (`80`); `4,294,967,296 : u32` (`76`), `true` -> succ tag (`79`), strip `nat` on `7` (`81`), mark `u32` result `nat` (`82`). |
| `83`, `88`, `90`, `93`, `101`, `103` | `0, K` | `path x y : type 0` (`83`), assumed path (`88`), `refl : path x x` (`90`), transport `f x -> f y` (`93`), carry `type 0` in `type 1` (`101`), `refl` ind `-> true` (`103`). |
| `84–87`, `89`, `91–92`, `94–100`, `102` / `104–106` | `E38@4` / `E38@32` | Path in `type 1` (`84`), bool end/`u32` carrier (`85–86`), free start (`87`), `refl` for `x -> y` (`89`), carrier on `refl` (`91`), `refl : nat` (`92`), bad motive/num/ignore path (`94–96`), bad witness/path/claim (`97–100`), carry `type 1` (`102`); mutated discarded path/method/motive (`104–106`). |
| `107`, `112`, `117`, `119` / `108–111`, `113–116`, `118` / `120–121` | `0, K` / `E38@4` / `E38@37` | Pair `(x, f x)` (`107`), `p.1 : f p.0` (`112`), discarded proj (`117`), `(3, true).0` (`119`); bad pairs/types (`108–111`), bad proj/label/fiber (`113–116`, `118`); changed dropped component (`120–121`). |
| `122`, `129` / `123–128`, `130` | `0, K` / `1, E38@49` | Sum ind (`122`), const motive (`129`); swap/drop/repeat methods (`123–125`), bad motive/elem/result (`126–128`), motive takes num (`130`). |
| `131`, `133`, `140` / `132`, `134–137`, `139` / `138` / `141` | `0, K` / `E38@4` / `E38@0` / `E38@33` | Rec sum (`131`), `nat -> main` (`133`), ctor value (`140`); `main -> nat` (`132`), `type 0`/`3` (`134–135`), no ctors/universe (`136–137`), wrong sum (`139`); cleared obligation byte (`138`); unlisted ctor (`141`). |
| `142`, `149`, `151`, `154`, `156`, `158`, `160–161` | `0, K` | Vec family (`142`), `cons` `num -> main a n` (`149`), `type 1` family on `type 0` index (`151`), implicit elem (`154`), vec ind (`156`), unused level (`158`), level family/ctor values (`160–161`). |
| `143–148`, `150` / `152–153`, `163–164` / `155`, `157`, `159`, `162`, `165` | `E38@46` / `E38@4` / various | Bad `nil`/`cons`/0 params (`143–148`, `150`); lowered universe (`152`), later-sum param (`153`), undeclared family/ctor (`163–164`); stuck family index (`155`: `E38@41`), zero-len motive (`157`: `E38@163`), unbound level (`159`: `E38@60`), pair-sum/pre-marked unlisted ctor (`162`, `165`: `E38@33`). |
| `166`, `172`, `174`, `177`, `179` / `167–171`, `173`, `175–176`, `178`, `180` | `0, K` / `E38@{30,93,63,131}` | Mutual sums/families & 1/2-motive inds (`166`, `172`, `174`, `177`, `179`); bad mutual payload/order/group (`167–168`, `170–171`: `@30`), 0 params (`169`: `@93`), cross-sum index (`173`: `@63`), bad methods/motives (`175–176`, `178`, `180`: `@131`). |
| `181`, `185`, `187`, `189` / `182–184`, `186`, `188`, `190` | `0, K` / `E38@{4,56,156}`, `E39` | Seq sum (`181`), elem-hyp ind (`185`), computed ind (`187`), 3-sum ring filling arena (`189`, 62 steps); non-strict-pos (`182–184`: `E38@4`), whole-elem hyp (`186`: `E38@56`), 1st-elem result (`188`: `E38@156`), 4,096 domains (`190`: `E39`). |
| `220` / `221–222` | `0, K` / `1, E38@4` | Give three unused usage inputs their keys in reverse order. Reuse the largest key (`221`) or the middle one (`222`) at the third input. |
| `223` / `224–225` | `0, K` / `1, E38@4` | Look up the second of eight usage keys. Reuse the first or second key for the final input. |
| `226` / `227` | `0, K` / `1, E38@4` | Swap the third and fourth keys before looking up the second. In 227 repeat the new third key at the final input. |
| `228` / `229` | `0, K` / `1, E38@70` | Rebuild two identical scopes in the same scratch space. In 229 use the first declaration's second key in the second declaration. |
| `230` / `231` / `232–233` | `0, K` / `E38@0` / `E38@4` | In `p.1.1.0 : p.0`, change an inner index to 2, project from a type or take the field at `p.1.0` instead. |
| `234` / `235` | `0, K` / `E38@4` | Apply two explicit levels, then replace the unused first level in the prefix with a boolean. Case 31 still checks a partial application before the second level. |
| `236` / `237` | `0, K` / `E38@38` | Rebuild a scope at the same address for a later declaration. In 237 borrow the first key and pair `(x, true)` with `x` now a `bool` instead of a `u32`. |
| `238` / `239` | `0, K` / `E38@4` | Repeat the domain change in two different scopes in the same round. |
| `240` / `241` | `0, K` / `E38@4` | Share the checked pair in its own scope or give `(true, true)` the same type and check slot at another address. |
| `242` / `243–245` | `0, K` / `E38@38` | Two calls to `f x` returning `(x, true)`. Replace either saved argument with `y` (243–244) or one saved result with `(y, true)` (245). |
| `246` / `247` | `0, K` / `E38@60` | Borrow the key and result type `(x = x, bool)` from a function over `u32` for one over `bool`. The scope address recurs in a new round. |
| `248` / `249` | `0, K` / `E38@4` | Make the same change between two scopes in one round. |
| `250` / `251–252` | `0, K` / `E38@56` | Two calls return the identity on `a` paired with `true`. Give the second call input `b` or claim its second component is a function on `a`. |
| `253` / `254–255` | `0, K` / `E38@68` | Save `(x, y)` for a call returning `(x, x)` or the other way around. Both results have the right type. |

**Why each check matters**: The kernel reconstructs types from binder identities/domains (sharing arena, numbers, substitution, conversion with the elaborator; discarding cached app/box/glue results; validating signatures separately; comparing open overload prefixes under left binder ids—saving 64,000 bytes in case `40`—while elaborator checks arities). Cases `18–24` and `56–60` catch errors hidden by reduction (`true`) or level substitution; `31` needs a fresh symbolic level; `41–44` validate recorded call results; `49–50` check `max` universe levels; `65–74` check second obligation bytes (offset `0`, cannot catch coordinated dual-byte erasure). New path/ind nodes (`84–87`, `89`, `91–92`, `94–102`) test endpoint/motive/method checks (`87` left, `85` right, `94` motive, `97`/`102` method); `104–106` catch mutated discarded calls; [pairs.lyr](../../../lyren/compiler/dependent/tests/pairs.lyr) (`107–121`: `118` well-formed type, `121` 1st, `108`/`110`/`120` 2nd, `116` labels); [sums.lyr](../../../lyren/compiler/dependent/tests/sums.lyr) (`122–141`: `130`/`123`/`125`/`141`; `134`/`132`/`139`/`136` would only fail later); [cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr) (`142–165`); [groups.lyr](../../../lyren/compiler/dependent/tests/groups.lyr) (`166–180`, `189` preserving old-term sharing); [functions.lyr](../../../lyren/compiler/dependent/tests/functions.lyr) (`181–188`). This graph check does not validate serialized bytes, missing source calls, effects, or ownership.

## Repeated inputs

In [row cases 21 and 23](../../../lyren/compiler/dependent/tests/cases.rows.lyr),
the checker accepts `a -> a -> a -> a` as a result and as an input.
Cases 22 and 24 give the last binder the first binder's key. The common
domain and the result still agree. Only extending the scope at the last
input reveals the collision. Both cases require `E38@4`.

## Records (`cases.records.lyr`)

Bytes `31`, `38`, `50`, `51`, `56`, `57`, `59`, `60`, `62–118`, `122`, `126`,
and `129–135` give exit status `0` and print `K`. The other cases give
status `1` and print
[E38 or E39](damaged.lyr) followed by LF.

| Bytes | Evidence |
| --- | --- |
| `0`–`2` | Older-than-key `p k` proves `q 0` (`0`); constructorless sum `∀ (a : type 0) -> a` (`1`) or pair with `type 0` (`2`). |
| `3`–`7` | Limb `≥ 10^9` (`type 5294967295 : type 1000000000`, `3`), hidden `u32` limb (`4`), `nat`-marked `5 : u32` (`5`), hidden `nat` mark (`6`), source-text binder usage (`7`). |
| `8`–`18` | Hidden/out-of-range records (mostly `E38@0`): hidden sum (`8`), hidden `main`/arg/ctor/local/type-arg (`9–13`), limb as entry (`14–16`), above-end sum/limb (`17–18`). |
| `19`–`30` | Unreduced lambda in normal value (`19`), numeral with overload type (`20`), duplicate-`u32` overload arms (`21–22`), `4,294,967,296` in `u32` (`23`), unbound `u`/`v` or numeral `1` in `max` (`24–26`), bad level schema (`27–29`), call applying fn type (`30`). |
| `31`–`37` | Opaque defs: valid (`31`: `0, K`), self-value (`32`), older->younger (`33`), `true : u32` (`34`), cleared obligation (`35`), captures `main` input `x` (`36`), pre-marked self-value (`37`). |
| `38`–`47` | 3-input call prefixes valid (`38`: `0, K`), bad type/val/unused inputs (`39–41`), self-headed prefix (`42`), prior lambda as next (`43`), wrong result (`44`), `.2` projection (`45–46`: fails `prepare_term`/`derive_projection`), `(true, false)` as domain (`47`). |
| `48`–`56` | Shared type in `t -> t` key (`48–49`, `55` fail; `50`, `56` `0, K`); inferred id-on-`true` (`51`: `0, K`; bad level/type/result `52–54`). |
| `57`–`63` | `g := f` open `| x -> f x` full arena (`57`: `K`; `f := g` `58`: `E39`; with room `g x` `59`: `K`); labeled tail full arena (`60`: `K`; `61` fails; `62–63`: `p.0` specialization `K`). |
| `64`–`112` | [Repeated type parameters](usages.md#repeated-type-parameters) (`0, K`). |
| `113`–`121` | [Comparing open pairs](../../../lyren/compiler/dependent/tests/pairs.lyr) with one or two spare records. |
| `122`–`125` | Compare an argument with a pair type under a pending substitution. |
| `126`–`128` | Recover the binder and domain after checking formation. |
| `129`–`136` | [Scan a shared domain](../../../lyren/compiler/dependent/specialize.md#keeping-a-binder) before substituting. |
| `137–138` | Reuse an application under a different binding after round renewal. |

Compare `(g x, h x)` at `(f x, f x)` under `x := y` with its instance at `y`.
Each field needs one scratch record. Case `113` expects equality. Cases
`114–116` change the argument in the type, first or second component
respectively and expect inequality. With two slots, `117–118` reopen `f x`
after `h y` has overwritten the record for `f y`. It must still equal `f y`
and differ from `h y`. With one slot, `119–120` expect `E39` outside kernel
replay or with no active round. Case `121` renews at the last round and
finishes in that slot.

Cases `137–138` derive `f 0`, rewind, renew and reuse the scope address
with a different result type. Only the permanent answer in `137` survives
the first rewind. Neither answer can be reused for the new binding.

In a full arena, `122` checks a variable of type `(nat, nat)` against
`(p, p)` under `p := nat`. With room, `123–125` change the first or
second component to `bool` or omit the binding for `p`. Expect `E38@4`.

With three records left, `126` derives `type 0 -> type 0` for the identity
and checks the returned key and both occurrences of the domain.
Cases `127–128` put a free variable in the domain or body and expect
`E38@4`. Before releasing the scratch used to check the domain, `126`
ran out of records. Opening the whole pair type did the same in `122` (`E39`).

Case `129` substitutes `p := (nat, bool)` into `a -> a -> bool` in a full arena.
Both occurrences of `a` point to the same 64 applications of `f` to `nat`.
Scanning each takes 129 visits. Repeating that walk used to exceed the
256 visits and force a fresh arrow (`E39`). Cases `130–133` check the
exact types after reducing `p.0` to `nat` in both domains, in only the first or
second domain, and in the result. Case `134` substitutes `p := 1` in the usage
of the inner binder even though both domains are the same `bool`.
Case `135` repeats `129` with two lambdas. With 256 arrows over the same
`bool`, case `136` still reaches the visit limit and gives `E39`.

## Paths, numbers, orders, transports, compositions, and higher sums

- **Paths (`cases.paths.lyr`, [paths by points](../../../lyren/.x/spec/12-kernel.md#paths-by-points), [faces.md](../../../lyren/compiler/dependent/faces.md))**:
  - `0` (`0, K`): path `f = | (n : nat) -> f n`; `1–3` (`E38@4`): call `g`, call `f 0`, take `u32`.
  - `4`, `14`, `16`, `19`, `21`, `23`, `25`, `27`, `29`, `31`, `33`, `35`, `38`, `40`, `42`, `44`, `46–50`, `52`, `55–58` (`0, K`): `| i -> p i` (`4`), discarded point (`14`), line path type (`16`, in `type 1` `19`), line path (`21`), plain ind (`23`), square diagonal (`25`), opaque `2 = 2` (`27`), `0 = 0` (`29`), discarded varying-line path (`31`), discarded calls (`33`, `35`), `| (x @ 1 : nat) -> x` (`38`), `3 : nat` (`40`), param sum (`42`), pair `(h i, h i)` with `a @ 0` (`44`), 16-level paired dims (`46–49`), renaming keys (`50`, `52`, reclaiming 9 records in `52`), usage `0 -> q` (`55–58`, reclaiming 10 in `56`, behind the last round in `57`).
  - `6`, `8–13`, `51`, `53–54` (`E38@0`): eta clause as ends (`6`), 3rd-end dim (`8`), link/younger-atom dim (`9–13`), free `y` under renaming (`51`, `53`, and `54` in a round of the same number behind the last one).
  - `5`, `7`, `15`, `17–18`, `20`, `22`, `24`, `26`, `28`, `30`, `34`, `36–37`, `39`, `41`, `43`, `45` (`E38@4`) & `32` (`E38@262`): swapped ends (`5`), false const (`7`), unbound dim (`15`), mismatched ends (`17–18`), `type 0` line (`20`), `refl` over line (`22`), ind over line (`24`), bad diagonal end (`26`), local `3 = 3` (`28`), `(refl, refl)` ends (`30`, `37`), const on face `j = 1` (`32`), bad saved call (`34`, `36`), `(refl, refl)` usage/glue/ctor-param (`39`, `41`, `43`), unreduced tag-65 hiding `a @ 0` (`45`).
- **Numbers (`cases.numbers.lyr`, [numbers](../../../lyren/.x/spec/12-kernel.md#numbers))**: `0`, `10`, `12`, `18`, `21–22` (`0, K`: `2m+n+3`, duplicate `m` in sum, `n ≤ n+2`, nat ind, `nat` motive, unreduced `3`); `9` (`E38@0`: limbless numeral); `1–8`, `11`, `13–17`, `19–20`, `23–27` (`E38@4`: wrong count/const `1–2`, bad product count/type/factors/rest `3–8`, `m+m+1 = m+1` `11`, flipped/ill-typed order or proof `13–17`, bad ind methods/claim/num/motive/record `19–20`, `23–27`).
  - With two limbs, `28` gives `K` for low words 1000000007 and 7 with high
    digit 2. Changing the low or high digit (`29–30`) gives `E38@4`. A
    reference inside a record or to address zero (`31–32`) gives `E38@0`.
  - Both endpoints share a square. A factor bound at `nat` (`33`) gives
    `K`. A factor bound at `bool` (`34`) or a fresh key with no binder
    (`35`) gives `E38@4`.
- **Orders** ([cases.orders.lyr](../../../lyren/compiler/dependent/tests/cases.orders.lyr),
  [proofs of orders](../../../lyren/.x/spec/12-kernel.md#proofs-of-orders))
  - `0`, `9`, `12` give `K` for `w*p + q`, refuting `n+1 ≤ 0` and `1*refl`.
  - `1–8`, `10–11`, `13` give `E38@4` for a reversed order, `refl` or `w*p`,
    numbers as proofs, a bad `p` or `p*q`, invalid refutations and `0 ≤ 2`.
  - `14–15` give `K` for `f 0 = f 1` and `f 0 = f 2` when the result type
    becomes `m ≤ n`. Replacing either proof with a number (`16–17`), dropping
    the right proof (`18`) or reversing the order (`19`) gives `E38@4`.
  - `20` gives `K` for a five-input call returning only the last argument.
    The fourth input proves `p x`, which opens to `0 ≤ 1`. Change `x` to `2`
    (`21`), replace the proof with `2` (`22`) or change the returned argument
    to `0` (`23`). Each must give `E38@82` during
    [replay](../../../lyren/compiler/dependent/trusted.md#delayed-unfolding).
  - `24` gives `K` for three calls of one head `| g -> g y` in the scope of `y`. The
    later calls take the type that the kernel derived for the first. Give the last
    an input of `bool -> nat` (`25`), move it out of the scope of `y` (`26`) or give
    it a head with the same key and body but `true` as its domain (`27`). The result
    stays `7`, so only the checks of the call can refuse it. Each must give `E38@4`.
  - `28` gives `K` for 8,192 applications of the same identity function to `y`.
    After 8,062 calls the kernel has used half the round numbers in this arena.
    Give the next call the function itself in place of `y` (`29`). The result
    still says `y`, but replay must check the input again and give `E38@30`.
  - `30` gives `K` for `h * 1 * 2 + h` with `h : x ≤ y`. Drop the proof of the
    first product (`31`) or add a number in place of the last proof (`32`)
    and expect `E38@4`. Point the second product back at the outer bound
    (`33`) and expect `E39` from the depth check.
  - `64–127` and `128–191` repeat cases `0` and `1` with 0 through 504 records
    in steps of eight. Expect `E39` until the case fits, then its usual result.
- **Transports (`cases.transports.lyr`, [transport](../../../lyren/.x/spec/12-kernel.md#transport))**: `0`, `9`, `15`, `17–18`, `23` (`0, K`); `3`, `22` (`E38@0`: link as face); `1–2`, `4–8`, `10–14`, `16`, `19–21`, `24` (`E38@90`: false const/face/line/end/value/unbound dim).
- **Compositions (`cases.compositions.lyr`, [composition](../../../lyren/.x/spec/12-kernel.md#composition))**: `0–2`, `17` (`0, K`: 0/1/2 sides, `| j -> p j`); `11–14` (`E38@0`: `x` as tube/sides/face/next); `3–10`, `15–16`, `18–21` (`E38@4`: wrong type/base/side/face/domain/claim, `PRF.COMP.010`; 3 unreachable shared guards have no case).
- **Higher sums (`cases.higher.lyr`, [sums with paths](../../../lyren/.x/spec/12-kernel.md#sums-with-paths))**: `0–1`, `5`, `7`, `9`, `11` (`0, K`: circle map, box on `loop`, rebuilt `loop` method, truncation, square copy); `2–4`, `13` (`E38@4`: bad ctor decl/square ends); `6`, `8` (`E38@66`: `loop` as elem / wrong method); `10` (`E38@78`: reversed truncation hyp); `12` (`E38@70`: reversed square method). At a [level parameter](../../../lyren/.x/tests/evidence/sums/levels.lyr), `14` keeps the motive and `16` erases it in a sum without paths (both `K`). Erasing it in a sum with a path fails at `15` (`E38@71`).

In a [shared constructor list](../../../lyren/compiler/dependent/trusted.md#constructor-order),
`edge : node leaf = end` uses `leaf` of the other family. Higher cases
`17` and `18` keep it earlier in the list, first in its original place
and then immediately before `edge` (`0, K`). In `19` it follows `edge`.
In `20` the point `node` of the same family follows `edge` instead.
Both fail at the family declaring the path (`1, E38@49`).

Higher case `21` applies a function to a number, an identity function and
another number before supplying the methods of a nested induction (`0, K`).
The result uses none of the three arguments. In `22`–`24`, replace each in turn
with `true` in the saved call or its prefix. Replay must still check all three
and reject the change at `main` (`1, E38@229`).

Higher cases `25` to `29` have a sum `main` that holds the opaque definition `o`.
Case `25` is valid (`0, K`). The value of `o` is then a younger record, `main -> nat` in
`26` and `main` in `27`. In `28` it stays older, but names `main` in front of its arrow.
In `29` the type of `o` is a younger record. All four give `E38@33`, at `main`, since
only the [order of the records](../../../lyren/compiler/dependent/trust.lyr) shows that
`o` cannot mention the sum.

## Assumption ledgers

[ledger.lyr](../../../lyren/compiler/dependent/tests/ledger.lyr) checks an allowed unit, mutates grant sets or reference events, and rechecks ([cross-checking dependencies](../../../lyren/compiler/dependent/trusted.md#cross-checking-dependencies), verified in [damaged.lyr](damaged.lyr)). Axioms `a`/`b` share a type; opaque `via` uses `a`; `both` needs `a, b`; `erased` passes `via` to `drop` (still requires `a`); `diamond` converges on `a`; `choose` has two level instances; `pick` needs two levels (`done` completes it). Cases `20–28` strip sets and direct refs (kernel still finds seals); `29` keeps the set to ensure logs cannot have gaps; `30` removes `boxed` and its level-0 instance from `mixed` (where `high` supplies grant + level 1); unit 1 shares an anonymous lemma between `uses` (needs `a`) and `free`. Case `31` checks a 400-decl sharing chain (`wide`/`v000` have `f a a`, only `wide` needs `b`) without propagating `b` or overflowing stack.

| Bytes | Exit & stdout | Change |
| --- | --- | --- |
| `0`, `15`, `31` | `0, K` | Unchanged (`0`), reverse grants of `both` (`15`), unchanged 400-decl chain (`31`). |
| `1`, `2` / `3`, `4`, `7` / `5` | `E38@{4,51}` / `E38@121` / `E38@140` | Drop grant of `a` (`1`) or `via` (`2`); omit/replace/dup grant of `used` (`3`, `4`, `7`); drop one grant of `both` (`5`). |
| `6`, `11` / `8`, `12–14` / `9` / `10`, `28` | `E38@{162,236,266,303}` | Grant/app on `clean` (`6`, `11`); lose/cycle/dup/alter `low` app (`8`, `12–14`); level 0 on `high` (`9`); lose inherited instance (`10`) or axiom head (`28`) in `alias`. |
| `16`, `17` / `18`, `23` / `19` | `E38@{379,400}` / `E38@457` / `E38@480` | Complete `midway` early (`16`) / drop `done` instance (`17`); drop `erased` grant (`18`) or ignored arg (`23`); drop `diamond` grant (`19`). |
| `20`, `29` / `21` / `22` / `24` / `25`–`27` / `30` | `E38@{507,523,554,640,577,668,702,771}` | Lose `direct` ref (`20`) or event only (`29`), `sealed` body (`21`), `inserted` proof (`22`), `prefix` ignored arg (`24`), `pair` uses (`25`), `in_type` domain (`26`), `nested` binder proof (`27`), `mixed` `boxed`+level-0 (`30`). |
| `32` | `E38@507` | Change the group on a reference in `direct` to `clean`, keeping the published entry and both sets intact. |
