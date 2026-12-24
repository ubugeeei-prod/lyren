# Native S0 language checks

The [suite runner](../suites.lyr) starts these checks in the bootstrap
directory after verifying the third-generation compiler and lowerer.
The runner forks for every case to isolate the arena and fuel budget.

- Cases 0–48 check the exact standard output of [programs](programs/),
  the bytes of equivalent B0 images and the identity of staged and
  direct ELF files. The repeated inputs exercise match order and effects.
- Cases 49–54 require a clean compilation and exit 1 with empty output.
  [A second run](traps.lyr) distinguishes division by zero, address and
  byte violations. Only the expected class of x86-64 guards targets the
  success stub in the scratch copy. The initial run uses the original ELF.
- Cases 55–242 compare both compilers with the expected diagnostic and
  source byte offset. Malformed [inputs](reject/) preserve significant
  whitespace, including some files without a final newline.
- Cases 243–251 use check mode on fragments with no execution.
- Case 252 checks that making a recursive component live increases image
  size. Unreachable recursion and invalid unused bodies are covered above.
- Case 253 writes a unit of 161 closed modules, each of which calls the
  function of the next one, and runs it.

The earlier [bootstrap suite](../native/) covers compiler fixed points,
the example tree, spec examples and the hand-assembled images.
