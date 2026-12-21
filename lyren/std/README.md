# Standard library

This package exercises the same manifest and test runner as application
packages. Run `lr test //std:spec` at the workspace root or in a member.
The suite links the local utf8 and arithmetic libraries before evaluating
its named cases. It is also a dependency of the workspace check task.

| Function | Contract |
| --- | --- |
| utf8_valid_prefix | Returns the byte length of the longest well-formed UTF-8 prefix. Compare with the input length to check a whole buffer. |
| checked_add, checked_sub, checked_mul | Return exact n on success or overflow when the unsigned 32-bit result is out of range. |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.
