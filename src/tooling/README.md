# S0 layout

[layout.lr](layout.lr) runs as a standalone Lyren program. From this
directory, with the Linux seed at /tmp/b0, run the following commands in
order, checking that each succeeds.

```
/tmp/b0 ../bootstrap/c0/core/compiler.b0 5000000000 < layout.lr > /tmp/layout.b0
/tmp/b0 /tmp/layout.b0 5000000000 < ../bootstrap/c0/core/tree.lr
```

It changes spacing between top-level declarations and around sum constructors.
A leading comment block stays with its declaration. Each inline match arm starts on a fresh line.
Local bindings keep their layout. The pass preserves LF and CRLF inputs and skips
unterminated quotes and non-ASCII input, unbalanced parentheses and sources
larger than 59,999 bytes. It only checks lexical boundaries. Other invalid
S0 programs may still receive whitespace edits.

The separate JavaScript prototype exercises editor versions and recovery.
Those features are not yet available in this standalone formatter.

## Model fixtures

Combine model.lr with a consumer and compile as S0 revision 3. Call
read_line with a reusable 196608-byte arena and offset 1. Zero means
EOF. A positive result is the object offset until the next read.
The first byte at each offset identifies the kind. The side table
records the exclusive end of each parsed value.

This reader accepts one object per line, nested objects and arrays,
plain printable ASCII strings without escapes, booleans and unsigned
decimal u32 integers. It rejects duplicate keys, unsupported JSON,
more than 16 container levels with scalar leaves, and lines longer
than 65533 bytes excluding LF. Invalid records trap before delivery.
