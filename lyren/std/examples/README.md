# Examples

Small programs that do a whole job with the [standard library](../README.md). Each
one holds its input, so it runs as it is:

```sh
lyren exec lyren/std/examples/feed.lyr < /dev/null
```

| Program | What it does | Modules |
| --- | --- | --- |
| [feed](feed.lyr) | Turns an RSS feed into a page, with whole links and without the ones that run a script | [xml](../encoding/README.md#xml), [html](../encoding/README.md#texts-inside-of-other-texts), [url](../net/README.md#urls), [template](../text/README.md#templates) |
| [guest_book](guest_book.lyr) | Answers a request of HTTP that brings a form and a cookie | [http](../net/http/README.md), [cookie](../net/http/README.md#cookies), [query](../net/README.md#urls), [media](../encoding/mime/README.md), [template](../text/README.md#templates) |
| [login](login.lyr) | Follows the answer of a server: the next request has the right target, host and cookie | [http](../net/http/README.md), [cookie](../net/http/README.md#cookies), [url](../net/README.md#urls) |
| [packed](packed.lyr) | Reads an answer that comes in chunks and is compressed | [http](../net/http/README.md), [deflate](../compress/README.md), [hex](../encoding/hex.lyr) |
| [letter](letter.lyr) | Lists the parts of a mail with their names, types and sizes | [multipart](../encoding/mime/README.md), [table](../text/README.md#tables) |
| [strangers](strangers.lyr) | Finds the addresses in a log that are in no allowed network | [regex](../regex/README.md), [address and block](../net/README.md#addresses) |
| [expenses](expenses.lyr) | Adds up the rows of a CSV file by one of its columns | [csv](../encoding/README.md#tables), [digits](../num/README.md#numerals), [table](../text/README.md#tables) |
| [notes](notes.lyr) | Turns lines of JSON into a table of Markdown and into CSV | [json](../encoding/README.md#json), [csv](../encoding/README.md#tables), [table](../text/README.md#tables) |
| [photos](photos.lyr) | Gives files a name that starts with their date, and tells of dates that do not exist | [regex](../regex/README.md), [calendar](../time/README.md), [path](../fs/README.md) |
| [ignored](ignored.lyr) | Says which files a .gitignore leaves over | [pattern](../text/README.md#patterns), [split](../text/README.md#modules) |
| [setting](setting.lyr) | Changes a line of a configuration and shows what would change | [diff](../text/README.md#differences), [split](../text/README.md#modules) |

[transcript.txt](transcript.txt) has the output of all of them. The
[tests of the command line](../../../.x/cli_tests.lyr) run them again and compare, so
write the new output into it after a change.
