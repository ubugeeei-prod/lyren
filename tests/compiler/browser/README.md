# The book in a browser

Other suites check the pages of the [book](../../../lyren/book/) as text and
their modules as native programs. This one opens the pages in a browser and
types into them. It is suite 61. `--all` leaves it out, because not every
machine has a browser.

| File | What it does |
| --- | --- |
| [devtools.lyr](devtools.lyr) | Start a browser, press keys, count nodes and workers, and read the clock |
| [letters.lyr](letters.lyr) | Check the guide that prints letters |
| [search.lyr](search.lyr) | Check the rules and their search |
| [labs.lyr](labs.lyr) | Check the queue lab, the parser lab and the request lab |
| [picker.lyr](picker.lyr) | Check the list of the standard library |
| [playground.lyr](playground.lyr) | Check the playground |
| [sites.lyr](sites.lyr) | Name the pages, their modules and their checks |
| [report.lyr](report.lyr) | Print the sizes and the times |
| [replay.lyr](replay.lyr) | Open every page four times, then the edition without scripts |

## Run

Build the runner of [chosen suites](../native/README.md#run-chosen-suites) on
Linux x86-64. Give it the path of Chrome or Chromium behind the number of lanes.

```sh
"$BUILD/replay" "$LOWER0" "$DIR" --only 61 4 "$(command -v google-chrome)"
```

The [resource workflow](../../../.github/workflows/resources.yml) does this with
the Chrome of its image after each push to main and every night. It does not run
for pull requests. If you change a page, start it on your branch by hand.

```sh
gh workflow run resources.yml --ref BRANCH
```

The runner first builds the pages, which takes most of the time. Then the
browser starts without a window, with an empty profile in `DIR/browser` and with
GNU `timeout`, which ends it after two minutes.

A check that fails names the page and the nodes that it looked for.

```text
DIR/browser/search.html
1 expected, 0 found: //div[@role='search'][not(@hidden)]
```

Open the page in your own browser and look for the same nodes there. The message
`the browser ended before DOM.getDocument` after two minutes means that this
command never got an answer. If it ends with `this many workers: 0`, a worker
of the playground did not end.

## What a check may use

The client speaks the [DevTools protocol][cdp] over two pipes, so nothing listens
on a port. A check never runs JavaScript of its own. It presses keys, inserts
text and counts the nodes that an XPath or a CSS selector finds. Use XPath for
text and attributes. The browser also counts a text that contains the query
itself, so keep CSS for what only it can ask, such as `:focus`, `:target`,
`:checked` and `:enabled`. Write Japanese as `\\uXXXX`, since a source of the
bootstrap language has ASCII only. Finish with a page before you open the next
one. The browser draws no frame for a covered tab, and the accessibility tree
waits for a frame.

[cdp]: https://chromedevtools.github.io/devtools-protocol/

## Cases

Each page opens four times. First it has to work.

| Page | What has to happen |
| --- | --- |
| `letters-offline.html` | The preview shows the program of the capital letter. The first letter of the other choice, 小, selects it and its program. |
| `search.html` | Two tabs reach the field. The accessibility tree has its name and the live count. 衛生 lists R039, R245 and R263. Enter leaves the field alone while an input method composes the word. Then it goes to the first result and, pressed again, to its rule. |
| `queue.html` | The example stands with its result, two idle rounds and the end in round 22. The lines `a` and `3` give `A` and one idle round, and `51` gives the message about the limit. The reset button brings both lines and the result back. |
| `parser.html` | The same with a text that contains 衛生 and an error at byte 7. |
| `request.html` | The same with `200 2`, and `400 invalid json` at byte 7. |
| `picker.html` | `read_exact` leaves 4 of 688 entries. Enter goes to the first of them, and the space bar chooses it. Both import statements name it. A second one joins it. |
| `playground.html` | The first example turns `衛生, playground` into `衛生, PLAYGROUND`, and the sizes of its code stand below. The address that Share writes opens with another program and this input, and nothing runs before one asks for it. Check, Lint, Format and Undo format each do their work on a program without an empty line between its declarations. |

Then a module gets an exception while the page is in use. No input is known that
does so to the guide, the parser lab or the request lab, so they have no such
case.

| Page | What happens | What has to be left |
| --- | --- | --- |
| `search.html` | 70,000 letters in the field | All 269 rules, a message, no search field |
| `queue.html` | 70,000 letters in the field | The last result, a message, no control that does nothing |
| `picker.html` | 70,000 letters in the filter | All 688 entries, also those that the filter had hidden. One can still choose. |
| `playground.html` | A division by zero, a program that never ends, one that C0 rejects | A message each time. Stop ends the second one and its worker. Go to the location selects the error of the third, and the repair typed there runs. |

Then a copy with a damaged first module opens. No browser compiles it. The text
of the page has to stand without a control that does nothing. Each page but the
guide says that nothing runs, and the playground also says why. The check of the
working page has to fail on the copy, with exactly the message that its first
missing node gives. Last, the page opens without scripts and has to be readable
as well.

`static.html` opens without scripts only. It has 394 pages, 269 rules and no
control that can be used, and a link leads to its target. After all pages the
browser holds no file, database, cache or local entry of them.

## Report

The suite leaves `pages.md` in its directory, and the workflow adds it to the
resource report.

- Script bytes: the scripts of the page without the modules in them.
- First answer: from the start of the navigation until the check sees the page
  answer.
- Event: from the key to the answer.
- JS heap: `JSHeapUsedSize` after the event. The memory of a module is not in it.
  Each run of one takes 1,088 KiB more, the only size that the
  [packager](../../../lyren/book/README.md#browser-module-checks) accepts.
