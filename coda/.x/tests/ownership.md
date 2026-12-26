# F2 verifier scenarios

[Graph contract](../spec/ownership.md). Pending for the owned-memory
adapter. Each row starts with fresh state. Read ranges as half-open.
The refusal column changes only the indicated part of the valid case.

| ID | Accept | Refuse |
| --- | --- | --- |
| F2.01 | Store through s0, read through successor s1 | Read through stale s0 |
| F2.02 | Transfer the same owner once on either arm | Send it twice on one edge |
| F2.03 | Both arms initialize byte 0, read after join | Only one arm initializes it |
| F2.04 | Loop carries the latest state as a block argument | Back edge substitutes preheader state after a write |
| F2.05 | Split [0,8) at 4 and merge updated halves | Claim [0,5) and [4,8) are disjoint |
| F2.06 | Merge disjoint grants from independent splits | Use bytes of another object to justify free |
| F2.07 | Pass overlapping read-only call arguments | Pass an overlapping writable argument |
| F2.08 | Reborrow exclusively and resume parent after end | Use parent while child remains live |
| F2.09 | Transfer payload, then initialize source again | Read the moved payload before reinitialization |
| F2.10 | Handle allocation failure with no owner | Release an owner on the failure edge |
| F2.11 | Release then allocate at the same base with fresh authority | Access the second generation with the old authority |
| F2.12 | End slot loan before a tail call | Pass that loan across frame destruction |
| F2.13 | Free once after the final grant ends | Release twice or while a grant survives |
| F2.14 | Dispose one zero-sized payload duty on its owner | Duplicate the duty across two empty partitions |
| F2.15 | Preserve observed call order across independent stores | Reverse two externally visible events on disjoint regions |
