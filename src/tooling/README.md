# S0 layout

[layout.lr](layout.lr) runs as a standalone Lyren program. From this
directory, with the Linux seed at /tmp/b0, run the following commands in
order, checking that each succeeds.

```
/tmp/b0 ../bootstrap/c0/core/compiler.b0 5000000000 < layout.lr > /tmp/layout.b0
/tmp/b0 /tmp/layout.b0 5000000000 < ../bootstrap/c0/core/tree.lr
```

It changes spacing between top-level declarations and around sum constructors.
A leading comment block stays with its declaration. Local bindings and match
arms retain their layout. The pass preserves LF and CRLF inputs and skips
unsupported quoted or non-ASCII input, unbalanced parentheses and sources
larger than 59,999 bytes. It only checks lexical boundaries. Other invalid
S0 programs may still receive whitespace edits.

The separate JavaScript prototype exercises editor versions and recovery.
Those features are not yet available in this standalone formatter.
