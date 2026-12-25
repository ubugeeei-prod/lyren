# Values of an unknown storage region

The [judgment replay](README.md) pins these programs as unsupported `region`.
In each a box may outlive its arena, and the
[checker](../../../lyren/elaborate/regions.md) cannot tell. The accepted and
the rejected forms are MEM.ALLOC.025 to MEM.ALLOC.100 of the conformance
suite. The first cases are scopes of temporary arenas, as in the
[storage](../../../lyren/.x/tests/ownership/allocation/storage.lyr) cases.

In case region_call the scope gives the box that `make` returns, in case
region_callback one that a callback returns whose effects no type tells, and
in case region_inner a box of the scope around it. No type says which region
holds the storage. In case region_discard the box is dropped where its arena
ends, and no chapter orders the two. All four are unsupported, never a
rejection.

Nine more cases, from region_write to region_record, leave by a write or by
the result of a call, as MEM.ALLOC.034 to MEM.ALLOC.055 of the
[escapes](../../../lyren/.x/tests/ownership/allocation/escapes.lyr) do. In
these a type hides the region: that of a helper that may store the box, of
a sum or a record, of a box that a function made or of a future. In
region_store the cell keeps a provider, and region_later has a function
below its use, whose own arena must not hide the one in question.

In the others a value holds the arena or the box, as in the
[owners](../../../lyren/.x/tests/ownership/allocation/owners.lyr) and the
[values](../../../lyren/.x/tests/ownership/allocation/values.lyr). A callee
may raise a box of its caller's arena in case region_raised, store one in an
older cell in cases region_lent and region_await, and give one in cases
region_applied, region_field and region_partial. The box that a call gives may
lie in the arena or not in cases region_two, region_older, region_given,
region_nested and region_result, and so may the one that the function of
region_arms gives. In case region_second another arena serves something in
between. In case region_passed a call returns the arena that it was given, and
in cases region_hidden and region_initial no type shows that a call makes one.
In case region_task nobody awaits a task that uses an arena of its scope's
body, and in case region_forked a failure may leave a task to the scope before
a box moves that the task uses. In cases region_joined, region_raced and
region_failed an inner scope drops a task of the scope around it, and a handle
moves that the task uses.

region_made, region_consumed, region_replaced, region_counter and region_paired
are correct programs that the checker cannot tell from wrong ones. region_far
is one that it accepts, since the type of a box says that it fails with `oom`
alone, so the storage that another function raises is no matter there. In the second and the third the box leaves the older cell before the
arena ends, as the cell moves or another box takes its place.
