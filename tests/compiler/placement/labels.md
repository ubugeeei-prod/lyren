# Programs of products with labels

The [value programs](values.md) of tuples whose parts have
[labels](../../../lyren/elaborate/products.md).

| Program | Shows | Observed |
| --- | --- | --- |
| labels_passed | Such products as inputs and results, inside one another, with one part and in another order. An input `(a : u32, b : u32)` annotates two names and has no labels. | the six values |
| labels_held | In an option, in a sum, as the rows of a table and as a place that changes. | `value (12, 4, 30, 32, some (h := 1, w := 2))` |
| labels_owned | One that owns a text, and `new (port : u32, name : string)`, whose fields are read through a loan. | `value ((name := "4!", n := 5), 16, 82)` |
| labels_dropped | One goes at the end of `main` with both of its boxes, and one in the function that takes it. | `heap-7 heap-6 heap-5`, then `value (3, 4)` |
| labels_order | The same labels in another order. | unsupported expression at the argument |
| labels_missing | A tuple without labels. | unsupported expression at the argument |

The checker rejects labels_order and labels_missing for their type and accepts the
others. The evaluator gives the same values and drops for those that pass.
