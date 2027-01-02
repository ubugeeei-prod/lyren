# Examples

Small programs that do a whole job with the [standard library](../README.md). Each
one holds its input, so it runs as it is:

```sh
lyr run lyren/std/examples/photos.lyr
```

| Program | What it does | Modules |
| --- | --- | --- |
| [feed](feed.lyr) | Turns an RSS feed into HTML, resolving relative links and keeping HTTP and HTTPS links | [html](../encoding.md#texts-inside-of-html), [url](../url.md), [xml](../xml.md) |
| [guest_book](guest_book.lyr) | Answers an HTTP form using a cookie and escapes both inputs for HTML | [http](../http.md), [percent](../encoding.md#texts-inside-of-a-url), [html](../encoding.md#texts-inside-of-html) |
| [login](login.lyr) | Follows a relative redirect after login and sends the cookies for the new path | [url](../url.md), [text](../text.md) |
| [letter](letter.lyr) | Lists the parts of a mail with their names, types and decoded sizes | [base64](../encoding.md#base64), [MIME](../mime.md), [table](../table.md) |
| [strangers](strangers.lyr) | Finds the addresses in a log that are in no allowed network | [regex](../regex/README.md), [address and block](../address.md) |
| [expenses](expenses.lyr) | Adds up the rows of a CSV file by one of its columns | [csv](../encoding/csv/README.md), [u32](../num/u32.lyr), [fmt](../fmt.md) |
| [notes](notes.lyr) | Turns lines of JSON into a table of Markdown and into CSV | [json](../json.md), [csv](../encoding/csv/README.md), [fmt](../fmt.md) |
| [appointments](appointments.lyr) | Confirms daily appointments that have a single UTC time | [calendar](../time/README.md#the-calendar), [clock](../time/README.md), [zone](../time/zone.md) |
| [photos](photos.lyr) | Gives files a name that starts with their date, and tells of dates that do not exist | [regex](../regex/README.md), [calendar](../time/README.md#the-calendar), [path](../fs/path.md) |
| [ignored](ignored.lyr) | Applies the last matching ignore rule | [pattern](../text.md#globs), [text](../text.md) |
| [setting](setting.lyr) | Changes the first matching setting or adds it, then shows a unified diff with one line of context | [diff](../diff.md), [text](../text.md) |
| [proposals](proposals.lyr) | Tries a series of edits on a newer copy and undoes them in reverse order | [diff and patch](../diff.md#applying-a-unified-diff), [list](../list.md) |

[feed](feed.lyr) reads the channel and item elements of an RSS feed.
A field can mix text and CDATA sections.
Only ordinary text uses the five predefined XML entities and decimal or
hexadecimal character references. The example escapes titles for text and
links for quoted attributes. A malformed link or a scheme other than
HTTP or HTTPS gives `#`. Both examples use a general
[XML reader](../xml.md).

Move the channel's title and link below its last item. The heading and
resolved links stay the same. An item's title and link belong to that
item alone, even if they appear first in the feed.

Replace the channel with `<channel/>` or `<channel></channel>`. Both
print an empty heading and list. Only a missing channel prints `no channel`.
An empty `<item />` still adds a row. With `<title/><title>Second</title>`
the first title is empty, so the heading stays empty.

Try `<item ><title >Tea > ice</title ></item >`. Spaces, tabs and line
breaks before the closing `>` of a tag leave the row unchanged. The
title still prints as `Tea &gt; ice`. A nested element contributes its text,
so `<title>Tea <b>house</b></title>` supplies `Tea house`.

The image before the channel title has its own title and link. Change
`Logo` or its URL. The heading stays `Tea &amp; Co` in the HTML and the
first link still resolves against `https://tea.example/news/`. The example
skips the whole image, including its children. The reader parses attributes,
so the `/>` inside the quoted label does not close the image.

The `Draft` item belongs to `extra`. Its apparent closing tag inside CDATA
is text, so the item adds no row. Move the item directly under the channel
to see a fourth row.

Try `Tea &#38; Caf&#xE9; &#x1F375;` as the channel title. Both programs print
`<h1>Tea &amp; Café 🍵</h1>`. Each reference is read once, so `&#38;lt;`
prints as `&amp;lt;`. Both readers report an unknown or invalid reference
as an XML error before printing any HTML.

Try `<![CDATA[&lt;]]>&lt;` as a title. The first `&lt;` is literal and the
second means `<`, so the HTML contains `&amp;lt;&lt;`.
With `<![CDATA[A </title> <item> B]]>`, the tags are part of the title.
The page still lists three items and shows `A &lt;/title&gt; &lt;item&gt; B`.

Put `<!-- <item><title>Draft</title></item> -->` above the first item.
The page still lists three items. In a title, `Tea<?edit keep?>house`
prints as `Teahouse`. Comments and processing instructions inside CDATA
are literal text, so `<![CDATA[<!-- visible -->]]>` is visible on the page.

A literal CR or CRLF in a title becomes one LF, including in CDATA.
A reference such as `&#13;` still gives a CR. In `A` followed by a CR,
`<!-- note -->`, an LF and `B`, the two line breaks stay separate.

[guest_book](guest_book.lyr) passes an HTTP request to `http.talk`.
It reads a name cookie and splits the form before decoding it, so `%26` in a
message stays part of the message. A [template](../template.md) inserts the escaped
name and message as text. The HTTP writer counts the escaped body, including its
last newline. The response takes 137 bytes.

Try `theme=dark; name = Mio` as the cookie and
`words&words=second&stars=12` as the 27-byte form. The guest is still Mio.
The first `words` has an empty value, so the message stays empty.
The same holds for `%77ords&words=ok` (16 bytes). A bare `%` cannot spell
`words`, so `%&words=ok` (10 bytes) shows `ok`. The server rejects
a malformed escape in an assigned value such as `words=%` with HTTP 400.

[login](login.lyr) reads a 303 response with two cookies.
It follows a relative link on the same server. The fragment stays out of the
request, the port stays in the Host field and only the root cookie goes to
`/home`. A cookie for `/admin` would also go to `/admin/users`, but it would
stay out of a request for `/administrator`.

Try `Path=/; Path=other` on the session cookie. The last
path is relative, so the cookie belongs to the original directory, `/account`.
The request to `/home` has an empty Cookie field. Change the link from
`../home` to `home` and the request to `/account/home` carries the session.

Change `admin=0` to `admin=Earl Grey` and leave its path at `/admin`.
The request to `/home` still carries the session. Set the admin path to
`/` and the Cookie field is empty. The space keeps the pair from being
sent, and the writer requires every selected pair to fit.
With `admin=Earl%20Grey`, both pairs go through.

[letter](letter.lyr) adds a folded
[extended filename](../mime.md#extended-parameters)
to a CSV attachment. The report shows `茶の葉.csv`.
Replace the starred value with `utf-8''%FF` or `utf-8''%0A`. Both give
`?`, one for invalid UTF-8 and one for a line break in a cell.

[letter_spec.lyr](letter_spec.lyr) sends only a quoted filename. The report
shows `menu.csv`. Try `filename="menu;2.csv"` in the attachment header.
The semicolon belongs to the name. If two parameters have the same
name, the first one counts, even when its value is empty.
The [media reader](../mime.md#media-types) checks the whole field.
Append `; broken` to the CSV type or disposition. A malformed type gives
`?` and a malformed disposition gives an empty name.

Try `filename="茶茶茶.csv"`. The [table](../table.md) measures its
ten display cells and keeps both file types below the type heading.

Empty parameters are skipped. With `attachment; ; filename="menu;;2.csv"`,
both semicolons inside the quotes stay in the name.
The first header with a given name also wins. Insert an empty
`Content-Disposition:` line before the attachment's disposition and its
name column stays empty. Insert it after that field and `menu.csv` stays.

Remove both headers of the first part, leaving the blank line after the
boundary. With `a\r\n\r\nb` as the body, the row shows `text/plain` and six
bytes. The second blank line belongs to the body. Only missing headers
get defaults. An empty `Content-Type:` shows `?` for the type and an empty
`Content-Transfer-Encoding:` shows `?` for the size.

The two hex escapes in `Caf=C3=A9` contribute
two bytes and the soft line break contributes none. The text has 14 bytes.
The CSV attachment has six, including its newline. The example counts Base64
output as bytes so that an attachment need not be text. See the
[multipart reader](../mime.md#multipart-mail) for the byte ranges of parts.

The parser reads boundary lines with CRLF or LF. Spaces and tabs may
follow the opening or closing marker. Try `--b 1\t\r\n` before the CSV
attachment and `--b 1-- \r\n` after it. The table stays the same.
A line before the first boundary or after the closing one is outside
the parts. Inside a part, `See --b 1` and `--b 1 more` are body text.

With just the ordinary name, replace the space before `filename` with `\r\n\t`
in the attachment. The name stays `menu.csv` because a tab can continue a header.
In the body, replacing `is =\r\nopen` with `is\r\n\topen` changes 14 bytes to
16. The line break and tab belong to the text.

The example uses `transfer.size` to count decoded quoted-printable bytes.
Try `a \t` and then `a=20` as the whole text part.
The first has one byte after decoding. The second has two because the
space was encoded. In `a= \t\r\nb` the padded soft break contributes no
bytes, leaving two. A broken escape such as `=Z0` prints `damaged`.

[photos](photos.lyr) prints a proposed name. Only a date at the start of the
last path component can change. Use one or two digits each for the day and
month, then exactly four for the year, with dots between the fields. A fifth
ASCII digit makes the whole prefix ineligible. In the [cases](photos_spec.lyr),
`31.2.2027.png` reports an impossible date but `31.2.20270.png` prints nothing.
The directory prefix and everything after the year stay byte for byte the
same, including repeated slashes and the first character of the caption.

[ignored](ignored.lyr) keeps each path in its own array slot. It tries
`out/old copy.txt`. The rule `out/**` excludes the whole path. Splitting it
at the space would print an extra `copy.txt` in the transcript.

A rule with a slash matches the whole path. Without a slash, it matches
only the last name. For `src/lib/keep.o`, the program borrows `keep.o` once
and tries the rules in reverse order. The later `!keep.o` keeps the file
before `*.o` can exclude it. This saves walking `src/lib/` again for every
name rule. A final slash leaves an empty name. Try `out/**` against `out`
and `out/` in the [paired cases](ignored_spec.lyr). Only the latter has a
component after `out`.

Append `!main.o\r` to the rules. The return belongs to
the pattern, so `*.o` still excludes `main.o`. End the rule with `\r\n` or
`\n` instead and `main.o` appears just after `main.c`.

[setting](setting.lyr) prints a diff, including the final newline.
Try `name = demo\r` as the input file. The added line starts with
`+name = demo\r\n` because a lone carriage return belongs to the name line.
With `name = demo\r\n` as input, the added line ends in just `\n`.

The example folds over the lines once. Each step
writes one line and keeps a flag that records whether it changed a key.
After the first match, later definitions pass through unchanged.
[Whole-file checks](setting_spec.lyr) cover blank lines, missing keys,
duplicate definitions and returns both with and without a line feed.

## Review a series of edits

Run [proposals](proposals.lyr). It uses [setting](setting.lyr) twice to
propose changing the port and turning on logging. Each proposal is a unified
diff against the result of the previous step, with one line of context.

The first copy has `log = auto`. The port edit fits, but the second edit
expects to remove `log = no`. The program reports step 2 and returns no
partly edited text. The second copy still has `log = no`, so both edits fit.
Its owner has changed from Sam to Rui outside both hunks. Check that Rui
appears both after the edits and after undo.

Try changing `mode = dev` in `current` to `mode = test`. This time the
line being replaced still matches, but its context differs. To see why
order matters, change the second proposal to set the port again. Now it
depends on the value written by the first. Undo starts at the last edit.

[The checks](proposals_spec.lyr) compare whole texts, including a final
line without a line break. The last five numbers are the steps that fail,
counted from 1 in the direction of the operation. A stored
[`patch.problem`](../diff.md#applying-a-unified-diff) also gives
the byte offset within that step's diff.

## Keep an appointment at the same local time

[Appointments](appointments.lyr) uses a clock whose offset changes from zero
to one hour at 02:00 UTC on March 28 and back at 02:00 UTC on October 31.
These are the rules of the example. It reads no time zone from the host.

Try a daily appointment at 02:30. The program visits each date in the
inclusive span, combines it with the requested reading and asks
[`zone.resolve`](../time/zone.md#readings) for a unique instant. On March 28
the clock skips 02:30. On October 31 it shows 02:30 twice. The two choices
are 01:30 UTC and 02:30 UTC. Only dates with exactly one choice contribute
to the confirmed count.

Change both appointments to `03:00`. Each span now has three confirmations.
Find the two consecutive appointments that are only 23 hours apart.
[Boundary cases](appointments_spec.lyr) use a half-hour shift at midnight
and check the last nanosecond of the affected interval.

## Run the examples

[transcript.txt](transcript.txt) records the output of the examples with the
evaluator and the native compiler. The [command-line tests](../../../.x/cli_tests.lyr)
compare each run with this file. Update it when the expected output changes.
