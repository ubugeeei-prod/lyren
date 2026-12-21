# 実習 F　固定長キューの動きを追う

[設計草案の実習 F](../../book/language-design.html#partF1) にある
入出力の例を、[Lyren のモデル](model.lr) で動かします。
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

Compile `model.lr` followed by this entry with the
[native compiler](../../../lyren/bootstrap/c0/core/).

~~~lr
let main :=
  | (_ : u32) -> match simulate "abcdefghijk" 10 with
    | invalid_input -> write 256
    | completed (output, idle, end, _) -> match end with
      | 22 when idle == 2 -> write (get (output, 10))
      | _ -> write 256
~~~

Expect one byte, `K`. The model accepts 0 to 64 printable ASCII bytes
and a delay of 0 to 50 rounds. A successful simulation returns the output,
idle count, final round number and a trace. Each row holds the numbers
of received and sent bytes and whether both tasks were blocked. The
final round has no row. Empty input stops on round one.

The [native tests](../../../tests/compiler/queue/schedules.lr) derive
per-round counts from elapsed time and available space. They cover every
length and delay with a repeating alphabet, plus separate boundary cases.
