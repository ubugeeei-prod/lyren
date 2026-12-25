# Requests of other tools

Suite 66 builds the filter for [proofs from other tools](../../../lyren/compiler/dependent/requests.md)
and asks it about the [fixtures](../../dependent/requests/) in one process.
[replay.lyr](replay.lyr) has their order. The answers must be those of answers.txt.

| Unit | What it shows |
| --- | --- |
| `library`, `lemma` | They stay, and each unit after them can use their names. |
| `goal`, `cases` | Both declare `goal`. The first one ended, so its name is free. |
| `weak` | An error comes with the place that the client gave, here 2000. |
| `ended` | The name of a unit that ended is unknown (E32). |
| `again` | A name of the library cannot have a second declaration (E33). It would stay, but a refused unit leaves nothing. |
| `four`, `five` | Units of the same shape with other numbers do not see each other's results. |
| `full` | The kernel runs out of room (E39), and the next unit has all of it again. |

A second process gets a unit that is too long and then a short one. Two others get a
request that ends in a word and one that ends in a text. They must fail without an answer.

A last process gets [numbers.lyr](../../../lyren/std/proof/numbers.lyr) and
[words.lyr](../../../lyren/std/proof/words.lyr) as its library and then the
[programs about machine words](../../dependent/words/). Seven of them hold. `lost` leaves
out the bound that keeps a sum from wrapping, `borrow` the order that a difference needs,
`narrow` asks for less than a mask gives, and `rounded` wants back what a shift dropped.

Each of these changes made the suite fail:

| Change | Answer |
| --- | --- |
| Give all rounds of the elaborator one number | No answer to `five`, out of fuel |
| Start each run of the kernel at the first round | E39 for `five` |
| Keep the error of the kernel | E39 for the unit after `full` |
| Keep the names of a unit that ended | E38 for `five` |
| Keep the registers of such a unit | The message of `weak` once more for `ended` |
| Leave the kernel out | `K` for `full` |
