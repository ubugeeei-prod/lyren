# Build a browser

Read a pocket guide to the harbor as HTML, fit it to a terminal and follow a link to the ferry. Edit all three pages in the multiline string `input` in the Playground.

:::hint Why does the same number take you to two different places?
Look at the first link on each page. The browser assigns numbers again every time it draws a page.
:::

Follow a CSS declaration through layout to the painted pixels.
[Open the project](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/browser)

```lyren
let env.core.(
  bool.(bool, false, true),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8, u32),
  option.(none, some),
  result.(err, ok),
  text.(str, string),
)

let env.std.(io.(print, println), slice, text, text.utf8)

let input := """
  A <h1>Harbor guide</h1><p>Follow the blue tiles from the pier to the old town.</p><a href="B">Ferry</a> or <a href="C">Market</a>
  B <h1>Ferry</h1><p>Boats leave at noon &amp; dusk.<br>Gate 4 faces the lighthouse.</p><a href="C">Market</a>
  C <h1>Market</h1><p>Try the lemon bread while it is warm.</p>

  1
  w
  b
  2
  f
  q
  """

let main :=
  | () -> (
    let clean := text.replace "\r" "" input;
    let all   := string.view clean;
    let (pages, keys) := match text.cut "\n\n" all with
      | some parts -> parts
      | none       -> (all, "");
    match text.starts "\n" all with
      | true  -> println "Missing page A."
      | false -> start pages keys
  )

let start : str -> str -> () / log, alloc, fail oom :=
  | pages keys -> match text.lines valid true pages with
    | false -> println "Bad page or line too long."
    | true  -> match page pages "A" with
      | "" -> println "Missing page A."
      | _  -> (
        let first := display pages "A" 0 32;
        browse pages first keys (str.len keys)
      )

let valid : bool -> str -> bool :=
  | false _  -> false
  | true row -> match utf8.next row with
    | some (id, body) when 65 ≤ id ∧ id ≤ 90 ∧ str.len body ≤ 511 ->
      slice.all ascii (str.bytes body)
    | _                                                           -> false

let ascii : ref u8 -> bool :=
  | b -> b ≤ 126

// Later definitions replace earlier ones, even with an empty body.
let page : str -> str -> str :=
  | pages id -> search pages id "" (str.len pages)

let search : str -> str -> str -> u32 -> str :=
  | _ _ found 0 -> found
  | pages id found left -> match text.cut "\n" pages with
    | none             -> lookup id found pages
    | some (row, rest) -> search rest id (lookup id found row) (left - 1)

let lookup : str -> str -> str -> str :=
  | id previous row -> match text.drop_start id row with
    | some body -> body
    | none      -> previous

// The trail holds one letter per visit. Only a successful follow truncates it.
let session := (
  | tab (string, u32, u32, string)
)

let display : str -> string -> u32 -> u32 -> session / log, alloc, fail oom :=
  | pages trail cursor width -> (
    let id   := part cursor (cursor + 1) (string.view trail);
    let body := page pages id;
    println "--- ${id} / ${width} cols ---";
    let links := layout body width;
    tab (trail, cursor, width, links)
  )

let part : u32 -> u32 -> str -> str :=
  | i j s -> match str.slice i j s with
    | ok piece -> piece
    | err _    -> ""

let browse : str -> session -> str -> u32 -> () / log, alloc, fail oom :=
  | _ _ _ 0 -> ()
  | pages state keys left -> match utf8.next keys with
    | none          -> ()
    | some (113, _) -> ()
    | some (b, rest) when 33 ≤ b ∧ b ≤ 126 -> (
      println "> ${part 0 1 keys}";
      let next := command pages state b;
      browse pages next rest (left - 1)
    )
    | some (_, rest) -> browse pages state rest (left - 1)

let command : str -> session -> u32 -> session / log, alloc, fail oom :=
  | pages state key -> (
    let tab (trail, cursor, width, links) := state;
    let history := string.view trail;
    let count   := str.len (string.view links);
    match key with
      | 98 when 0 < cursor -> display pages trail (cursor - 1) width
      | 102 when cursor + 1 < str.len history -> display pages trail (cursor + 1) width
      | 119 -> display pages trail cursor (52 - width)
      | _   -> (
        let old := tab (trail, cursor, width, links);
        match key with
          | 98  -> (
            println "No earlier page.";
            old
          )
          | 102 -> (
            println "No later page.";
            old
          )
          | n when 49 ≤ n ∧ n ≤ 48 + count -> follow pages old (n - 49)
          | _ -> (
            println "Choose 1-9, b, f, w or q.";
            old
          )
      )
  )

let follow : str -> session -> u32 -> session / log, alloc, fail oom :=
  | pages old index -> (
    let tab (trail, cursor, width, links) := old;
    let target := part index (index + 1) (string.view links);
    match page pages target with
      | "" -> (
        println "Page missing.";
        tab (trail, cursor, width, links)
      )
      | _ when cursor = 63 -> (
        println "History full.";
        tab (trail, cursor, width, links)
      )
      | _ -> (
        let prefix := part 0 (cursor + 1) (string.view trail);
        display pages "${prefix}${target}" (cursor + 1) width
      )
  )

let token := (
  | chunk  str
  | gap
  | boundary
  | heading
  | anchor str
  | hidden
)

// The unread markup, current column, pending word and numbered links.
let line := (
  | pending (str, u32, string, string)
)

let layout : str -> u32 -> string / log, alloc, fail oom :=
  | body width -> (
    let start := pending (body, 0, "", "");
    let pending (_, col, word, links) := scan 9 width start;
    end_line (place (string.view word) col width);
    links
  )

// Every token consumes at least one byte. Nine splits cover 512 tokens
// with only nine calls on the stack above the current token.
let scan : u32 -> u32 -> line -> line / log, alloc, fail oom :=
  | 0 width state     -> advance width state
  | depth width state -> (
    let pending (body, col, word, links) := state;
    let current := pending (body, col, word, links);
    match body with
      | "" -> current
      | _  -> (
        let middle := scan (depth - 1) width current;
        scan (depth - 1) width middle
      )
  )

let advance : u32 -> line -> line / log, alloc, fail oom :=
  | width state -> (
    let pending (body, col, word, links) := state;
    let (item, rest) := next_token body;
    match item with
      | chunk s -> pending (rest, col, "${word}${s}", links)
      | hidden  -> pending (rest, col, word, links)
      | gap     -> pending (rest, place (string.view word) col width, "", links)
      | boundary  -> (
        end_line (place (string.view word) col width);
        pending (rest, 0, "", links)
      )
      | heading   -> (
        end_line (place (string.view word) col width);
        print "#";
        pending (rest, 1, "", links)
      )
      | anchor id -> (
        let n := str.len (string.view links);
        match n with
          | 9 -> pending (rest, col, word, links)
          | _ -> pending (rest, col, "${word}[${n + 1}]", "${links}${id}")
      )
  )

let end_line : u32 -> () / log :=
  | 0 -> ()
  | _ -> println ""

// Delay the space until we know whether the next word fits.
let place : str -> u32 -> u32 -> u32 / log, alloc, fail oom :=
  | "" col _     -> col
  | word 0 width -> paint word width (str.len word)
  | word col width when width < col + 1 + str.len word -> (
    println "";
    paint word width (str.len word)
  )
  | word col _ -> (
    print " ${word}";
    col + 1 + str.len word
  )

let paint : str -> u32 -> u32 -> u32 / log, alloc, fail oom :=
  | word width left when width < str.len word ∧ 0 < left -> (
    println "${part 0 width word}";
    paint (part width (str.len word) word) width (left - 1)
  )
  | word _ _ -> (
    print "${word}";
    str.len word
  )

let next_token : str -> (token, str) :=
  | source -> match str.get 0 source with
    | none               -> (hidden, "")
    | some 60            -> tag (part 1 (str.len source) source)
    | some 38            -> entity (part 1 (str.len source) source)
    | some b when b ≤ 32 -> (gap, part 1 (str.len source) source)
    | _ -> (
      let end := plain source 1 31;
      (chunk (part 0 end source), part end (str.len source) source)
    )

// Collect ordinary ASCII together. Stop before a tag, an entity or a gap.
// Bound the depth even for a word spanning the whole page.
let plain : str -> u32 -> u32 -> u32 :=
  | _ i 0 -> i
  | source i left -> match str.get i source with
    | some 60            -> i
    | some 38            -> i
    | some b when 32 < b -> plain source (i + 1) (left - 1)
    | _                  -> i

let tag : str -> (token, str) :=
  | tail -> match text.cut ">" tail with
    | none               -> (chunk "<", tail)
    | some ("h1",  rest) -> (heading,  rest)
    | some ("/h1", rest) -> (boundary, rest)
    | some ("p",   rest) -> (boundary, rest)
    | some ("/p",  rest) -> (boundary, rest)
    | some ("br",  rest) -> (boundary, rest)
    | some (body,  rest) -> (link body, rest)

let link : str -> token :=
  | body -> match text.drop_start "a href=\"" body with
    | none -> hidden
    | some tail -> match utf8.next tail with
      | some (id, "\"") when 65 ≤ id ∧ id ≤ 90 -> anchor (part 0 1 tail)
      | _                                      -> hidden

let entity : str -> (token, str) :=
  | tail when text.starts "amp;" tail -> (chunk "&", part 4 (str.len tail) tail)
  | tail when text.starts "lt;"  tail -> (chunk "<", part 3 (str.len tail) tail)
  | tail when text.starts "gt;"  tail -> (chunk ">", part 3 (str.len tail) tail)
  | tail -> (chunk "&", tail)

```

:::play ex-browser
Open in Playground
:::

## Run it {#run}

Keep the blank line inside `input`. Above it, each line starts with a page ID from `A` to `Z` followed by up to 511 ASCII bytes of HTML. The browser opens `A`. Below the blank line, try changing the commands and running again.

Use `1` through `9` to follow a numbered link, `b` to go back, `f` to go forward and `w` to switch between 32 and 20 columns. The browser echoes each command after `>` until `q` or the end of input. The sample prints the following transcript.

```text
--- A / 32 cols ---
# Harbor guide
Follow the blue tiles from the
pier to the old town.
[1]Ferry or [2]Market
> 1
--- B / 32 cols ---
# Ferry
Boats leave at noon & dusk.
Gate 4 faces the lighthouse.
[1]Market
> w
--- B / 20 cols ---
# Ferry
Boats leave at noon
& dusk.
Gate 4 faces the
lighthouse.
[1]Market
> b
--- A / 20 cols ---
# Harbor guide
Follow the blue
tiles from the pier
to the old town.
[1]Ferry or
[2]Market
> 2
--- C / 20 cols ---
# Market
Try the lemon bread
while it is warm.
> f
No later page.
```

## Turn markup into tokens {#tokens}

Trace `<a href="B">Ferry</a>` through `next_token`. The opening tag takes 12 bytes. The tokenizer returns `anchor "B"` and the rest of the text, starting with `F`. The next call returns `chunk "Ferry"`. Ordinary text stops at a gap, `<`, `&` or the end of the input. A run longer than 32 bytes continues in another chunk to keep the recursion in `plain` shallow. The closing tag becomes `hidden`, just like other unrecognized tags.

This small HTML subset expects lowercase tags and the exact double-quoted link form above. It recognizes `<h1>` for a heading, `<p>` for a paragraph and `<br>` for a line break. The entities `&amp;`, `&lt;` and `&gt;` each occupy one column after decoding.

## Fit words to a line {#layout}

The browser holds the unread text, the column, the current word and the link targets in `pending`. Each call to `advance` consumes at least one byte. To read up to 511 bytes without nesting a call for every letter, `scan` halves the work nine times. At depth zero it handles one token. At depth one it handles two, and at depth nine it can handle 512.

The browser collects chunks in `word`. A new chunk never introduces a space. For the first nine links on a page, `advance` stores the destination in `links` and adds a marker such as `[1]` to the same word as the label. That makes `[1]Ferry` one eight-column word.

At a space, `place` prints the pending word. It waits until the next word is ready to print the separating space. On the ferry page, `Boats leave at noon` uses 19 columns. Adding a space and `&` would take 21, so at width 20 the ampersand starts a new line. If a single word exceeds the width, `paint` prints a line at a time.

## Follow the history cursor {#history}

The first `1` records `B` after `A` in the 64-entry history. Resizing redraws `B` without adding a visit. Going back moves `cursor` to `A` and keeps both letters in `trail`. Choosing `2` now copies the trail through the cursor and appends `C`, replacing `AB` with `AC`. That explains the final message.

Replace the commands with `1 b f 1 q`. Which page opens on the second `1`?

:::answer Check your answer
You reach the market on page `C`. Going forward restores the ferry page and rebuilds its link table. There, link 1 points to the market. On the harbor page the market was link 2.
:::

## Sources {#sources}

:::sources
[env.std.text](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md)
:::
