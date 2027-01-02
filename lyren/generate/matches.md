# Matches

How the generator writes a `match`, as one of the steps of
[lowering](lowering.md#lowering). It covers which arm runs, and who owns the parts of
the subject. [Guards](guards.md) have a page of their own.

- **Matches.** The subject is evaluated once, then S0 selects one arm.
  Each arm runs in a group of its own whose floor is the unwind stack as
  the match found it, like the part that `attempt` protects: a failure
  inside the arm undoes what the arm acquired, and then the match fails
  and undoes the rest. Only the selected arm runs, so a destination threads
  through it: `box.init (match k with | 0 -> leaf 0 | _ -> leaf 1)`
  reserves the box, then builds one leaf. Every arm gives the type that
  the match is checked against, or else the first arm's type, as the
  checker checks each arm against the result that earlier arms fixed.
  A `none` that nothing typed, also one that ends an arm after other steps,
  fixes no type, so the next arm with a value tells what it holds:
  `| false -> none | true -> some n` gives an option of
  the type of `n`. Such a none is as many zeros as one of a word, which a
  payload of one word that copies and holds nothing takes as well. Any other
  option, of a text, a box or a pair, needs other words for the none, so the
  arms are lowered a second time against that option, as for the values that
  arms take below, also where the arms own what their function holds from the
  first pass on.
  After an arm of `string`, an arm of `str` is unsupported: the checker
  accepts it where a `str` is expected around the match, which the
  generator does not see, and rejects it anywhere else. The value
  reaches what any arm's value reaches. A
  match on a word needs a final `_` or name unless the other arms exhaust
  the type. The [coverage check](../elaborate/guards.md#coverage) rejects
  shadowed source arms before generation, including a fallback after
  both Boolean values. An intrinsically empty payload needs no fallback.
  For `fin n`, [decisions.lyr](decisions.lyr) counts the distinct heads
  against the bound and emits a branch only for a pattern that occurs.
  For an option or result with one possible tag, it takes that tag from
  the payload types. For example, only `none` can inhabit `option (fin 0)`.
  In a match on `result u32 never`, an explicit `err _` cannot run, even
  as the first arm with a guard.
  The [result cases](../.x/tests/types/matches/results.lyr) check both
  orders and both choices of the empty payload.
- **Matches on a sum in a slot.** A local subject must still hold its value,
  which moves into the match, as
  [chapter 26](../.x/spec/26-destruction.md) says. `slot_tag` selects the arm by the
  constructor's tag, and an arm copies its word fields with `slot_first` and
  `slot_second` before its body. The match drops the value once the
  selected arm has its own, or with the rest when the match fails:
  `match sample () with | leaf x -> leaf x | _ -> leaf 9` prints
  `heap+9` before `heap-N heap-2 heap-1`.
- **Decisions.** An arm that looks inside a payload, as `cons (x, nil)`
  does, can fail after its constructor matched, and a later arm may still
  match. So when some arm of a match does, the match first reads the
  subject in place and decides which arm matches, as one S0 expression that
  gives the arm's number, and then selects the arm by that number. For
  `last`, line breaks added:

  ```lyren
  let v2 := match slot_tag m v1 with
    | 1 -> (match slot_tag m (slot_second m v1) with
      | 0 -> 0
      | _ -> 1)
    | _ -> 2;
  ```

  A decision requests, moves and drops nothing, so an arm that fails, at
  any depth, leaves the subject as it was, and each arm's body stands once
  in the program. It tests one place at a time, left to right, and reads
  only fields that the constructors found so far have. The same walk, run
  without output, finds a value that no arm takes and an arm that no value
  selects. A family that had an index may leave out a constructor, since the
  [checker](../elaborate/declarations.md#families-with-an-index) knows that no
  value there has it. The decision gives such a case the number of the first arm.
- **Consuming matches.** Reading a handle field in place would make it a loan into the
  value. So when an arm names a handle field, a box too, the match consumes its subject
  instead, as [chapter 26](../.x/spec/26-destruction.md) allows for a value without a
  custom destructor: a local subject moves into the match, and the local is then moved.
  An arm that names a handle field reads every handle field of its constructor into a
  value it owns, under its name or none, then frees the node with `slot_free`, which
  prints nothing. A field whose own pattern names a handle is taken apart the same way,
  and any other field stays whole, so `node (node (c, _), leaf 5)` takes `c`, frees two
  nodes and holds the inner node's right field and the leaf. Any other arm holds the
  whole value. Each arm drops what it still holds at its end, after its value, so
  `mirror` of `sample ()` prints `r+2 r-2 r+1 r-1` between the input's `r+N` and the new
  node's.
- **Values that arms take.** An arm may move a value that a local outside the
  match owns, as `| 0 -> xs | _ -> nil` moves `xs`. The match gives such a value to
  all its arms: each owns it from its start on and drops at its end what it
  did not move. A first pass over the arms finds what they move, and the
  second one writes them, see [given.lyr](given.lyr). A value goes at the end
  of its own scope. Where that is not the end of the arm, and one arm moves the value
  while another keeps it, the kept one goes on behind the match with a word that
  says which arm ran, and its drop asks that word, see [perhaps.lyr](perhaps.lyr).
  Moves of outer owners inside an attempt or `defer` are tracked across the protected
  group with a cell so outer drops stay in their original scope order, see
  [failure handlers](lowering.md).
