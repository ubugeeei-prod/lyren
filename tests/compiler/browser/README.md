# The book in a browser

Other suites check the pages of the [book](../../../lyren/book/) as text and
their modules as native programs. This one opens the pages in a browser and
types into them. It is suite 61. `--all` leaves it out, because not every
machine has a browser.

| File | What it does |
| --- | --- |
| [devtools.lyr](devtools.lyr) | Start a browser, press keys, count nodes and read the clock |
| [search.lyr](search.lyr) | Check the page with the rules, with and without its search |
| [report.lyr](report.lyr) | Print the sizes and the times |
| [replay.lyr](replay.lyr) | Open every page, a damaged copy and the edition without scripts |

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
GNU `timeout`, which ends it after a minute.

A check that fails names the nodes that it looked for.

```text
1 expected, 0 found: //div[@role='search'][not(@hidden)]
```

The copy of the page is `DIR/browser/search.html`. Open it in your own browser
and look for the same nodes there.

## What a check may use

The client speaks the [DevTools protocol][cdp] over two pipes, so nothing listens
on a port. A check never runs JavaScript of its own. It presses keys, inserts
text and counts the nodes that an XPath or a CSS selector finds. Use XPath for
text and attributes. The browser also counts a text that contains the query
itself, so keep CSS for `:focus` and `:target`. Write Japanese as `\\uXXXX`,
since a source of the bootstrap language has ASCII only.

[cdp]: https://chromedevtools.github.io/devtools-protocol/

## Cases

| Page | What has to happen |
| --- | --- |
| `search.html` | Two tabs reach the field. The accessibility tree has its name and the live count. 衛生 lists R039, R245 and R263. Enter leaves the field alone while an input method composes the word. Then it goes to the first result and, pressed again, to its rule. |
| The same with a damaged module | One exception. No search field is left, and all 269 rules stand on the page. The check of the working page fails with exactly the message above. |
| The same without scripts | No search field, all rules |
| `static.html` without scripts | 394 pages, 269 rules, no control that can be used, and a link leads to its target. |

## Report

The suite leaves `pages.md` in its directory, and the workflow adds it to the
resource report.

- Script bytes: the scripts of the page without the modules in them.
- First answer: from the start of the navigation until the check sees the page
  answer.
- Event: from the key to the answer.
- JS heap: `JSHeapUsedSize` after the event. The memory of a module is not in it.
