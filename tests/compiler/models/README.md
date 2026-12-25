# Replays of reference models

A reference model is a program that plays the rules of one chapter. It reads
the rows of a scenario file, gives each row its timeline, and says for each
claim of the row whether it holds.

[replay.lyr](replay.lyr) wants every claim to hold. Then it breaks one rule of
the model at a time, and at least one claim has to fail each time. A rule that
nobody would miss stops the suite. The whole listing is pinned.

| Model | Rules | Listing |
| --- | --- | --- |
| [Scheduler](../../../lyren/.x/tests/models.md#scheduler-model) | [concurrency.lyr](concurrency.lyr) | [concurrency.txt](concurrency.txt) |
| [Cache](../../../lyren/.x/tests/models.md#cache-model) | [artifacts.lyr](artifacts.lyr) | [artifacts.txt](artifacts.txt) |

Run a replay alone as the [native replay](../native/README.md) describes, with
the parts of its row in [suites.lyr](../suites.lyr).

[extra.jsonl](extra.jsonl) is for another suite,
[native/models.lyr](../native/models.lyr).

## Read a listing

```text
concurrency_late: cancel during mandatory cleanup after success committed
  race of 2
  1: asks 1, acquires 1
  2: ready 0 -> decide success 0, stop 1
  3: cancel -> remember parent cancellation
  4: closes 1 -> release 1, publish success 0
  history (1, 0, 1, cancellation) omitted 0
  holds complete cleanup and preserve success
```

The first line is the ID and the scenario of a row. A timeline beside the rows
has no ID and names the row that it stays close to. The second line is what the
model starts with. Every other line that starts with a number is an instant,
with what came until then and what the model did about it. After them stands
what is left at the end, unless there is nothing to say. Each claim of the
expectation has a line with `holds` or `fails`.

The cache has no clock, so its lines start with the build that does something.
In its manifests, `small 10:3 @1` is the entry `small` with the object 10 of 3
bytes, which generation 1 used last.

The end of the listing has a part for each rule, with the claims that fail
without it.

```text
without the mask of a scope that closes
  concurrency_late: cancel during mandatory cleanup after success committed
    fails complete cleanup and preserve success
```

## Change a model

1. A new row needs a timeline with its ID and its scenario in `rows.lyr` of the
   model. Until then the listing says `pending`. Another wording of the
   scenario fails, so that a row cannot change without its timeline.
2. A new claim needs an arm in `claims.lyr`. Ask there about what the listing
   shows, never about the state of the model.
   [notes.lyr](../../../lyren/.x/runner/notes.lyr) has the questions that all
   models share.
3. A new rule needs a `control`. `right` is a part that the sources of the
   model have once, and `wrong` stands there without the rule.
4. Run the replay. It leaves the new listing as `listing` in its directory.
   Read each difference against the chapter before the file replaces the pinned
   one.
5. The replay compiles a model with the
   [wide limits](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens)
   of C0. The plain ones stop the scheduler model with `E6`, too many
   instructions, and its timelines are the largest part of it.
