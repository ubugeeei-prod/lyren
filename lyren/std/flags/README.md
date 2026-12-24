# Command line flags

[flags.lyr](flags.lyr) is the module `env.std.flags`. It reads the arguments
of a program, as `getopt` and Go's `flag` do.

```lyren
let env.std.flags

let options := [flags.switch "dry-run", flags.setting "seed"]
```

`flags.parse options arguments` then answers with one of four variants.

| Variant | Meaning |
| --- | --- |
| `items found` | Every option with its value and every operand, in their order |
| `unknown name` | An option that is not in the list |
| `no_value name` | A setting at the end of the arguments |
| `extra_value name` | A switch with a value, as `--dry-run=yes` |

`choice_of name found` is `chosen text` for the last option with a name and
`absent` if there is none. A switch has the empty text. `operands found` is
the list of the other arguments.

A setting takes the text after `=` or the whole next argument, even if that
starts with a dash. `-seed` is the same as `--seed`. After `--` every
argument is an operand, and so is `-` alone. Letters do not combine: `-ab`
is one option with the name `ab`.
