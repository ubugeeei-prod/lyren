# Mail and forms

This package is `//bootstrap/codec/mime`. Its modules read and write the parts that mail,
forms of a web page and messages of HTTP have in common. They work on texts that are
complete and open no connection.

| Module | Holds |
| --- | --- |
| [codec.mime.fields](fields.lyr) | [Lines](#fields) such as `Subject: Hello`: `parse`, `encode`, `value_of`, `values_of` |
| [codec.mime.media](media.lyr) | [Media types](#media-types) such as `text/html; charset=utf-8`: `parse`, `text_of`, `parameter` |
| [codec.mime.quoted](quoted.lyr) | [Quoted-printable](#quoted-printable): `encode`, `decode` |
| [codec.mime.multipart](multipart.lyr) | [Several parts](#several-parts) in one text: `parse`, `encode`, `packed`, `content` |

```lyren
let env.core.num.(u32)
let env.deps.bootstrap.codec.mime.media
let env.deps.bootstrap.codec.mime.multipart
let env.deps.bootstrap.io.print

let note  := [("Content-Type", "text/plain; charset=utf-8")]

let table := [
  ("Content-Type", "text/csv"),
  ("Content-Disposition", "attachment; filename=\"may 2026.csv\""),
]

let letter := [
  multipart.packed multipart.as_printable note "Caf\xc3\xa9 is open.\n",
  multipart.packed multipart.as_base64 table "day,cups\n1,40\n",
]

// The data of each part again.
let show : [multipart.part] -> u32 :=
  | parts -> match parts with
    | [] -> 0
    | [first, ..rest] ->
      let _ := match multipart.content first with
        | multipart.holds data   -> print.text data
        | multipart.damaged      -> print.line "This part is damaged."
        | multipart.unknown name -> print.line name
      show rest

let main : u32 -> u32 :=
  | _ -> match multipart.encode "=_7c1f" letter with
    | multipart.written text ->
      let _ := print.text text
      match multipart.parse "=_7c1f" text with
        | multipart.parsed again            -> show again
        | multipart.wrong (flaw := why, ..) -> multipart.explain why |> print.line
    | multipart.bad_boundary -> print.line "The boundary has a wrong sign."
    | multipart.clash _ -> print.line "The boundary stands in a part."
    | multipart.unfit _ -> print.line "A field does not fit in a line."
```

```text
--=_7c1f
Content-Transfer-Encoding: quoted-printable
Content-Type: text/plain; charset=utf-8

Caf=C3=A9 is open.

--=_7c1f
Content-Transfer-Encoding: base64
Content-Type: text/csv
Content-Disposition: attachment; filename="may 2026.csv"

ZGF5LGN1cHMKMSw0MAo=
--=_7c1f--
Café is open.
day,cups
1,40
```

The last three lines are the data of the two parts again.

## Fields

`fields.parse folds text at` answers `parsed (fields, after)` with the fields as pairs,
or `wrong (at, flaw)`. The flaw `no_end` stands for a text that stops before the empty
line, so a program that still receives bytes tries again with more. `explain` gives
a sentence for a flaw.

| `folds` | A line that starts with a space |
| --- | --- |
| `fields.joined` | goes on with the value of the line before, as in mail |
| `fields.refused` | is wrong, as in HTTP |

`value_of name fields` answers `found` with the first value or `missing`, and
`values_of` has all of them. The case of a name does not count. `encode` answers
`written text`, or `unfit number` for the first field with a name that is none or with
a line break in its value. So a value from outside cannot bring in a field.

## Media types

`media.parse` answers `parsed (media (name, parameters))` or `wrong at`. It takes
`Content-Disposition` too, since a name without a slash is fine. `parameter "charset"
it` answers like `fields.value_of`. A parameter that comes twice has its first value.
Parameters of RFC 2231, such as `filename*=utf-8''x`, stay as they are.

## Quoted-printable

`quoted.encode quoted.lines text` turns each line break into CR LF, for a text.
`quoted.encode quoted.data bytes` keeps them as bytes, for anything else. No line has
more than 76 characters. `decode` answers `means` or `wrong at`. It takes away spaces
at the end of a line, as RFC 2045 asks, and lets bytes from 128 on pass.

## Several parts

A part is `multipart.part (fields, body)`. `parse boundary text` finds the parts
between lines with the boundary, `content` takes the data out of one, whichever way it
was packed, and `packed` makes one. Its first argument is `as_is`, `as_printable`
or `as_base64`. The body of a part can be the text of other parts.

`encode boundary parts` refuses what would not come back: `bad_boundary`,
`clash number` for a part with a line that starts like the boundary, and `unfit
(part, field)`. A program that writes parts from outside draws its boundary at
random and takes another one after a clash.

Encoded words in a field, such as `=?utf-8?q?Caf=C3=A9?=`, lists of mail addresses and
dates are not here yet.
