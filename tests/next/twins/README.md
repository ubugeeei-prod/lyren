# Two sources with one digest

`one.lyr` and `two.lyr` have the same length and the same
[digest](../../../lyren/build/native/workspace_host.lyr), and so have `accepted.lyr`
and `refused.lyr`. The digest is a pair of polynomials in 257 and 65599 modulo 2^32.
The two names of 32 letters in these files follow the Thue-Morse sequence and its
complement, and an odd factor cannot tell those apart.

So a digest names the place of a stored result, and nothing more. Whoever takes the
result compares the whole input. The [transcript](transcript.txt) runs each pair in
order: `two.lyr` gives 2 and `refused.lyr` is refused, although the program of the
other one is there.
