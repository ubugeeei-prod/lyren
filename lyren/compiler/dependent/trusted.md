# The trusted base

The dependent checker looks at each unit twice. The elaborator reads the source and
writes a term and a type for every declaration into records. Then the kernel derives
the types of these terms again, from the records alone. This page lists the code that
has to be right before the answer means anything. Nothing here is proved. What a claim
of soundness needs is in [chapter 12](../../.x/spec/12-kernel.md#soundness-obligations),
and proofs that a solver finds rest on more, see
[Tono and the kernel](../../../tono/kernel.md). `lyr check` has no kernel for
those. It lets [two replays](../../audit/README.md) decide.

## What an accepted unit means

Every program of the checker calls `check_all` in [declarations.lyr](declarations.lyr).
It calls [kernel.lyr](kernel.lyr) for a theorem as soon as that has no error, since the
records of its proof are dropped then, and for all other declarations at the end. The
unit is accepted only if neither half finds an error. So both halves have to agree.
What `lyr check` keeps from [an earlier run](modules.md#checked-once) is trusted too.
Then these hold for the records:

- The value of each declaration has its type. So do both arms of an overload.
- The function and the argument of each call match, and its result is what the
  substitution gives.
- Each sum is strictly positive, fits its universe and lists its own constructors.

That the records say what the source says is the word of the elaborator alone.

## Code that both halves use

One fault here deceives both halves at once, so this is where a mistake costs most. It
is about 1,760 of the 2,730 lines that the kernel runs, without comments and blank
lines.
Normal forms of numbers and the orders of proofs have 230 of them, and
[composition.lyr](composition.lyr) and [transport.lyr](transport.lyr) have 345.
For each row a copy of the checker got the fault, and accepted the statement.

| Part | A fault | Both halves accept |
| --- | --- | --- |
| Records, [arena.lyr](arena.lyr) | `reject` does not store a mismatch | Anything |
| Numbers, [syntax.lyr](syntax.lyr) | `compare_nat` skips the high digits | `p 5000000001` from `p 4000000001` |
| | `fits_word` lets every number pass | `5000000000 : u32` |
| Levels, [terms.lyr](terms.lyr) | `below` lets a level be under itself | `type 0 : type 0` |
| Lines of types, terms.lyr | `carrier_at` always takes the start | An end of another type for a path |
| Conversion, [substitution.lyr](substitution.lyr) | Two calls always agree | `f 1 = f 2` |
| | Two points of a path always agree | A loop is its own reverse |
| | `same_sides` always agrees, for two [boxes](paths.md#composition) | `join p q = join p r` |
| | Two products always agree | `m * n = m * m` |
| | `same_input` skips the usage | An erased input for one that is used |
| Normal forms, [arithmetic.lyr](arithmetic.lyr) | `at_most` lets a smaller numeral pass | `5 ≤ 3` |
| | `recur` takes an unknown number for 0 | `twice n = 0` |
| Proofs of orders, arithmetic.lyr | `joint` forgets the right side of a proof | `a + c ≤ b` from `a ≤ b` and `c ≤ d` |
| | `area` forgets one half of its right side | `2 * a * b ≤ b * b` from `a ≤ b` |
| | `refuted` lets every order pass | A value of any type from `n ≤ 0` |
| | Two proofs always agree | `p 2 refl` from `p 1 refl` |
| [Transport](paths.md#transport), transport.lyr | `moved` takes every line for a constant one | A path from a type to itself changes no value |
| [Glued types](paths.md#equal-types), [glue.lyr](glue.lyr) | `glued` takes the first side also where its face does not hold | An element of two equal types is one of every type between them |
| | `same_glued` in substitution.lyr always agrees | `ua f` and `ua h` are one path |
| Pairs, substitution.lyr | `same_components` skips the second ones | `(p.0, p.0) = p` |
| Projections, substitution.lyr | `project` takes the other component | `(1, 2).0 = 2` |
| Induction, [kernel_sums.lyr](kernel_sums.lyr) | A method gets its own claim | Any claim about the elements of a sum |
| Paths of sums, [higher.lyr](higher.lyr) | `path_goal` states the claim at the left end alone | Every point of the circle equals `base` |
| Positivity, kernel_sums.lyr | `misplaced` skips the inputs of functions | A sum of functions on itself, so a term without a value |
| Overloads, kernel.lyr | `distinct_heads` lets `u32` differ from `u32` | Two results for one input |

The [dimension terms](faces.md#terms-and-faces) of faces.lyr belong here too. They have
[tables and laws](../../../tests/compiler/faces/README.md) of their own. The normal forms
are compared with [exact arithmetic](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel)
at drawn points.

[shared.lyr](../../../tests/compiler/evidence/shared.lyr) has sources that must fail for
the lines that no other test needs. A change of shared code adds one there, unless the
tables of [invalid evidence](../../../tests/compiler/evidence/mutations.md) or a
conformance case already notice the fault.

## Code of the kernel alone

The other 970 lines, in kernel.lyr, [kernel_paths.lyr](kernel_paths.lyr),
kernel_sums.lyr, [kernel_glue.lyr](kernel_glue.lyr) and arithmetic.lyr. The elaborator
has the same rules in code of its own. So a fault here lets damaged records pass, but no
source. Only glued types need kernel_glue.lyr and glue.lyr, so a unit without `ua` rests
on neither.

| Functions | They ask |
| --- | --- |
| `prepare_evidence`, `check_fields` | Is each declaration, sum and call on the list, and does each field name a record below the end? |
| `verify_entry`, `verify_typed`, `verify_value` | Is the recorded type a type, and does the value have it? |
| `call_scope`, `verify_input`, `replay_reduction` | Do function, argument and result of a call match in the scope of the call? |
| `derive_step` and the rules below it | Which type has the term? There is one rule for each kind of term. |
| `verify_side`, `verify_overlap`, `scope_on` | Is each side of a box a point of its type that starts at the base, and do two sides agree, on each cell and in its scope? |
| `verify_map`, `verify_equivalence`, `verify_uniqueness` | Is each side of a glued type an equivalence to its type, on each cell and in its scope? |
| `extend_scope`, `assumption`, `verify_cells` | Is each variable, level and dimension in scope, and each key there once? |
| `verify_chain`, `derive_step` | Has an opaque definition its type, and was it verified before the term that uses it? |
| `derive_number`, `derive_order` | Are all parts of a sum, a product and an order numbers? |
| `derive_bound`, `derive_joint`, `derive_scaled` | Does an order follow from the proof that it names, and are the parts of a proof proofs? |
| `derive_refuted` | Can no number satisfy the order, and is the motive about its proof? |
| `derive_recursion` | Has an induction over nat a motive, two methods and a number of the right types? |
| `verify_sum`, `derive_induction` | Is the sum well formed, and has an induction one motive for each sum and one method for each constructor? |

## What the kernel cannot see

A fault in one of these points checks another statement than the written one, or accepts
a unit that should fail.

- **Reading.** If the parser takes a number or a name for another one, the records state
  something else, and that is checked. The same holds for what the source leaves out:
  levels, implicit arguments and the arm of an overload.
- **Usage.** The kernel compares the usage of inputs in types. Whether a body uses its
  inputs as written is the word of the elaborator, with the count in
  [uses.lyr](uses.lyr).
- **Completeness.** The kernel checks the declarations and calls that it finds among the
  records. `read_unit`, `check_unit` and `reduce_call` have to hand over all of them.
- **Names.** Only the elaborator knows that a name is unknown, declared twice or hidden
  by an inner one. A unit can declare a name of the prelude such as `nat` itself.
- **The dialect.** [dialect.lyr](dialect.lyr) decides whether a source comes here at
  all. The answer `S` means that it does not, and says nothing about proofs.
- **The printed type.** [display.lyr](display.lyr) cuts large types with `...`, and
  nobody reads the text back.

## What else has to hold

- **The rules.** The calculus of chapters 9 to 12, as the kernel has it, has no proof of
  consistency yet.
- **The compiler.** [C0](../../bootstrap/c0/) and its lowerer turn the checker into the
  program that runs. They come from the pinned boot image, and nobody compares the
  machine code with the source.
- **The process.** `alloc` gives zeros, an access outside of a buffer ends the process,
  and a `u32` wraps around. Running out of depth or records gives E39, and running out
  of instructions ends the process. None of them accepts anything.
- **The caller.** It passes on all bytes of the file and waits for the exit status.
- **The filter for [requests](requests.md).** It has the kernel check the new records of
  a unit alone. So nothing but the kernel may write into the older ones, which are in an
  arena of their own.
- **The system and the hardware** below them.

The kernel is a second look and no second checker. It runs in the same process on the
same records, and the elaborator wrote the register that says where they end.
