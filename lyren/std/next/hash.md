# Hashes

[Library modules of the next dialect](README.md)

`env.std.hash` gives a `u64` that stands for a text or for a value of several parts. It
finds the slot in a table, and two values with other hashes differ. The
functions request no effect, and their answers never change, so a file may keep
them.

```text
$ cat slot.lyr
let env.std.hash

let user := (
  id   : u64,
  name : string,
)

let hashed : ref user -> u64 :=
  | u ->
    hash.start
      |> hash.text (string.view u.name)
      |> hash.join (hash.mix u.id)

let slot : u64 -> u32 :=
  | h -> u32 (h & 1023)

let main :=
  | () -> slot (hashed (user (id := 7, name := "Ada")))
$ lyren exec --next lyren/std/next/hash.lyr slot.lyr
value 501
```

| Function | Answer |
| --- | --- |
| `start` | The hash of no bytes |
| `byte b h` | The hash `h` with one more byte |
| `text s h` | The hash `h` with every byte of a text, by FNV-1a with 64 bits |
| `mix n` | The bits of `n` spread over the word, by the last step of SplitMix64 |
| `join part whole` | One hash for the hash of the parts so far and that of the next |

- `h |> text a |> text b` is the hash of both texts in a row. So `"ab"` and
  `"c"` have the hash of `"a"` and `"bc"`. Write a `byte 0` between them, or
  `join` the hashes of both.
- `mix` never gives two numbers one answer, and `mix 0` is 0. A counter or an
  address needs it before a mask, as its low bits alone fill few slots.
- `join a b` and `join b a` differ. A set has no order, so add the hashes of its
  members instead.
- Whoever chooses the texts can choose colliding ones. A table that strangers
  fill needs a secret start, and no function here protects one.

[vectors.lyr](../../../tests/next/hash/vectors.lyr) has the numbers that the
authors of both functions published, and
[laws.lyr](../../../tests/next/hash/laws.lyr) checks on 5,000 numbers that `mix`
has an inverse. The [transcript](../../../tests/next/hash/transcript.txt) runs them
as native programs and the first one also in the reference evaluator. Then it
shows the error for a number in the place of a text.
