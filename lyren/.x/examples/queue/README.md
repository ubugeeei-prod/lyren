# 実習 F　固定長キューの動きを追う

[設計草案の実習 F](../../book/language-design.html#partF1) にある
入出力の例を、[Lyren のモデル](model.lyr) で動かします。
実機の割り込みやデバイスへのアクセスはありません。

一周ごとに、受信を一度、次に送信を一度試みます。
キューには最大 8 バイト入ります。満杯のときは受信を保留し、
その周で送信できても、次の受信は次の周まで待ちます。
入力の終了を初めて検出した周は、処理が進んだと数えます。

`simulate "abcdefghijk" 10` では 8 周目にキューが満杯になり、
9、10 周目はどちらの処理も進みません。11 周目に A を送り、
12 周目にようやく i を受け取ります。21 周目に K を送り、
22 周目に終了します。結果は `ABCDEFGHIJK`、待機は 2 回です。

## Run the model

Compile `model.lyr` followed by this entry with the
[native compiler](../../../bootstrap/c0/core/).

~~~lyren
let main : u32 -> u32 :=
  | _ -> match simulate "abcdefghijk" 10 with
    | invalid_input -> write 256
    | completed (output, idle, end, _) -> match end with
      | 22 when idle = 2 -> write (get (output, 10))
      | _                -> write 256
~~~

Expect one byte, `K`. The model accepts 0 to 64 printable ASCII bytes
and a delay of 0 to 50 rounds. A successful simulation returns the output,
idle count, final round number and a trace. Each row holds the numbers
of received and sent bytes and the step of the round, which is `moved`, or
`waited` when both tasks were blocked. The final round has no row. Empty
input stops on round one.

The [native tests](../../../../tests/compiler/queue/schedules.lyr) derive
per-round counts from elapsed time and available space. They cover every
length and delay with a repeating alphabet, plus separate boundary cases.
At delay 50 the tests also replace the last byte of each nonempty input
with every byte from 0 to 255. This puts every printable character in
each ring slot, including after wraparound. The [oracle](../../../../tests/compiler/queue/oracle/schedule.lyr)
checks the output and the entire history for those inputs. The other
161 byte values must each give invalid input.

## Inspect the Japanese trace

Combine [the bounded buffer](../../../std/doc/buffer.lyr), `model.lyr`,
`input.lyr`, `trace.lyr` and the
[print entry](../../../../tests/compiler/queue/print.lyr). Apply the
[document source filter](../../../std/doc/) before C0. Send up to 4096 bytes on stdin.
The first line is the printable input. Separate it from the delay with LF. Use decimal
digits with optional surrounding spaces or tabs. An empty second line means zero. Later
lines are ignored. Other spellings accepted by JavaScript conversion,
such as hexadecimal or exponential notation, are outside this exercise.

The output keeps the draft's column widths, waiting markers and Japanese
error text. The first line contains the transmitted characters. The final
row has no trailing LF. An empty first line produces only the summary
and headings.

## Run a single UI event

Use [lab.webidl](../../../../tests/compiler/web/idl/lab.webidl) with the
[two passes](../../../std/web/idl.md#generate-from-the-live-names).
For each pass, combine these sources and apply the document filter,
then the [template expander](../../../compiler/macros/).

1. [status.lyr](status.lyr), then `lyren/bootstrap/text/utf8.lyr` and the probe or final
   bindings
2. `text.lyr`, `frame.lyr` and `lab_target.lyr` from `lyren/std/web/`
3. `lyren/std/doc/buffer.lyr`, then `model.lyr`, `input.lyr` and `trace.lyr`
4. [event.lyr](event.lyr)

The static page and the handler both call `queue_class!(ok)` with the
validity of the simulation they display. Expansion keeps the Boolean
test in the caller so changing the input can change the class.
The replay checks the discovered bindings against
[the explicit selection](../../../std/web/lab_bindings.lyr).
Only the second pass supplies the program for C0. Fold the resulting
B0 image before native or Wasm lowering.

Send one action byte (0 for Run, 1 for Reset) and two UTF-8 strings,
the live textarea value followed by its default. Prefix each with its
byte length as two bytes, low byte first. Each may contain up to 4096
bytes. Run uses the live text. Reset restores and runs the default.

On success read two length-prefixed strings, the chosen text and the
output class (`valid` or `invalid`). All remaining bytes give the output
text. Invalid exercise input produces a Japanese message. Malformed
frames, including extra bytes, trap before output. Buffer all writes
until the instance returns and discard the buffer on failure.
