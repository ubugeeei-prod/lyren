# Reading and writing XML

[Bytes as texts](encoding.md) · [Source](encoding/xml.lyr) ·
[RSS example](examples/feed.lyr)

`env.std.encoding.xml` reads one XML 1.0 document from a UTF-8 `str`.
The result owns its strings. A name keeps its prefix, so a search for
`title` leaves `atom:title` alone. Attribute names must be unique on the
same element. Children and attributes keep their order.

Take `<tea id="1"><title>Ice &amp; <b>lemon</b></title></tea>`.
After `let tea := xml.parse source`, the following lookups borrow the tree.

| Expression | Result |
| --- | --- |
| `xml.attribute "id" tea` | `some "1"` |
| `xml.child "title" tea` | A loan of the first title, wrapped in `some` |
| `xml.child "b" tea` | `none` because the bold element is inside the title |
| `xml.text_of tea` | `"Ice & lemon"` |

`xml.inside name step initial tree` folds over all direct children with
that name. The step takes the accumulator and a loan of a child. For example,
the RSS reader prints one link per item under the channel. Neither an item
under an extension nor a title under an image counts.

## What survives a round trip

An `element (name, attributes, children)` can contain elements and
`data words`. Reading coalesces adjacent pieces of text and drops empty
pieces, comments and processing instructions. CDATA contributes its literal
text. Elsewhere the reader resolves decimal and hexadecimal references and
the five predefined names once. It changes literal CR and CRLF to LF and
literal attribute whitespace to spaces before adding referenced characters.

`xml.encode tree` consumes the tree and gives a string. It writes double
quotes around values, escapes markup, and uses numeric references where
reading a literal would change the character. It writes an empty element
as `<tea/>`. Writing a data node on its own gives escaped content.
Inspect a tree before passing it to the writer. The writer keeps pending
closing tags and remaining siblings together on an explicit stack.

When a nested element has trailing text or siblings containing only text,
`text_of` saves views of those pieces. It can then descend without keeping
a call frame per level. Inner suffixes come before outer ones. The
[mixed-content cases](../../tests/stdlib/encoding/xml/mixed.lyr) check
both the complete text and serialization after 5,000 such levels. A path
with two further branching subtrees at each level still needs call frames.

## Boundaries and failures

The reader accepts an initial BOM and a version declaration. An encoding
declaration can name UTF-8 or US-ASCII. The latter requires ASCII after
the declaration. A DOCTYPE may give an external identifier. The reader
never opens it. An internal subset can contain whitespace, comments and
processing instructions. Declarations and parameter entity references fail
with `has_declarations`. Namespaces and DTD validity are outside this reader.

Catch `xml.problem` when parsing. Its `at` counts bytes from zero in the
original input and `what` gives the flaw. A truncated token reports
`no_end` at the end of the input. Catch `xml.flaw` when writing a tree
with an invalid name, repeated attribute or illegal character. In both
cases `xml.explain` gives a description. Allocation can also fail with
`oom`.

The [replay](../../tests/stdlib/encoding/xml/transcript.txt) includes
mixed content, failure positions, a rejected child loan and the
[deep and wide samples](../../tests/stdlib/encoding/xml/limits.lyr).
The prefix check visits every UTF-8 boundary before the end of the sample.
The first result is zero when every prefix is incomplete. Each remaining
pair counts bytes of descendant text and of the serialized element.

The [long input](../../tests/stdlib/encoding/xml/runs.lyr) puts the same
12,000 references between CRLF and CR in an attribute and in element
content. Each run collects bytes until its delimiter. The reader copies
the result once when it finishes that value or text node.
