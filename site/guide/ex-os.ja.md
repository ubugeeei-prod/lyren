# 小さな OS カーネル

3 つのタスクを輪につなぎ，7 と 8 を順に送ります．A が 1 を足し，B が結果を 2 倍にして，C が応答を受け取ります．A が最初のバイトを取り出す前に C が次のバイトを送ろうとする場面を追います．

:::hint C は最初のバイトを上書きできる？
受信箱に入るのは 1 バイトだけです．6 ティック目と 15 ティック目で，C が実行する命令のアドレスを比べてみましょう．
:::

実機に近い例では，QEMU でディスクから起動し，Notes に文字を打ってから Tab を押してみてください．どのタスクがキーを読み，どの順番で 2 枚のウィンドウを描き直すでしょうか．[プロジェクトを開く](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/os)

```lyren
let env.core.(
  arith.(mod),
  array.(slice),
  bool.(bool, false, true),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8, u32),
  option.(none, option, some),
  text.(bytes, str, string),
)

let env.std.(io.(print, println), text)

let status := (
  | ready
  | receiving
  | sending
  | halted
)

// Name, program, PC, register, state and one optional message.
let task := (
  | cpu (u32, bytes, u32, u32, status, option u32)
)

// The running task comes first, followed by its destination and its sender.
let ring := (
  | queue (task, task, task)
)

let main :=
  | () -> (
    let input := "4\n?+!?+!\n?*!?*!\n7!+!??\n";
    let (q, rest) := line input;
    let (a, bc) := line rest;
    let (b, last) := line bc;
    let (c, _) := line last;
    match (quantum (str.bytes q), load 0 a, load 1 b, load 2 c) with
      | (some n, some x, some y, some z) -> schedule (queue (x, y, z)) n n 36
      | _ -> println "Need quantum 1-9 and 3 lines of 1-16 ops: 0-9 + * - ^ ! ?"
  )

let line : str -> (str, str) :=
  | input -> match text.cut "\n" input with
    | none -> (input, "")
    | some (row, rest) -> match text.drop_end "\r" row with
      | some part -> (part, rest)
      | none      -> (row,  rest)

let quantum : bytes -> option u32 :=
  | q when slice.len q = 1 -> (
    match q[0] with
      | b when 49 ≤ b ∧ b ≤ 57 -> some (u32 b - 48)
      | _                      -> none
  )
  | _                      -> none

let load : u32 -> str -> option task :=
  | id row when 0 < str.len row ∧ str.len row ≤ 16 -> (
    let code := str.bytes row;
    match valid code 0 with
      | true  -> some (cpu (id, code, 0, 0, ready, none))
      | false -> none
  )
  | _ _ -> none

let valid : bytes -> u32 -> bool :=
  | code i when i < slice.len code -> (
    match instruction code[i] with
      | true  -> valid code (i + 1)
      | false -> false
  )
  | _ _ -> true

let instruction : u8 -> bool :=
  | 33 -> true
  | 42 -> true
  | 43 -> true
  | 45 -> true
  | 63 -> true
  | 94 -> true
  | b when 48 ≤ b ∧ b ≤ 57 -> true
  | _                      -> false

let schedule : ring -> u32 -> u32 -> u32 -> () / log, alloc, fail oom :=
  | k q left ticks -> match pick k with
    | none -> (
      println (outcome k);
      report k
    )
    | some offset -> match ticks with
      | 0 -> (
        println "tick limit";
        report k
      )
      | _ -> (
        let next := match offset with
          | 0 -> k
          | 1 -> rotate k
          | _ -> rotate (rotate k);
        let after := step next (37 - ticks);
        match pick after with
          | some 0 when 1 < left -> schedule after q (left - 1) (ticks - 1)
          | _                    -> schedule (rotate after) q q (ticks - 1)
      )

let rotate : ring -> ring :=
  | queue (a, b, c) -> queue (b, c, a)

let pick : ref ring -> option u32 :=
  | queue (cpu (_, _, _, _, ready, _), _, _) -> some 0
  | queue (_, cpu (_, _, _, _, ready, _), _) -> some 1
  | queue (_, _, cpu (_, _, _, _, ready, _)) -> some 2
  | _                                        -> none

let outcome : ref ring -> str :=
  | queue (
    cpu (_, _, _, _, halted, _),
    cpu (_, _, _, _, halted, _),
    cpu (_, _, _, _, halted, _),
  ) -> "complete"
  | _ -> "deadlock"

let name : u32 -> str :=
  | 0 -> "A"
  | 1 -> "B"
  | _ -> "C"

let report : ring -> () / log, alloc, fail oom :=
  | queue (a, b, c) -> match first a with
    | 0 -> (
      show a;
      show b;
      show c
    )
    | 1 -> (
      show c;
      show a;
      show b
    )
    | _ -> (
      show b;
      show c;
      show a
    )

let first : ref task -> u32 :=
  | cpu (id, _, _, _, _, _) -> id

let show : task -> () / log, alloc, fail oom :=
  | cpu (id, _, pc, r, state, _) -> (
    let label := match state with
      | ready     -> "ready"
      | receiving -> "receiving"
      | sending   -> "sending"
      | halted    -> "halted";
    println "${name id} pc=${pc} r=${r} ${label}"
  )

let step : ring -> u32 -> ring / log, alloc, fail oom :=
  | k tick -> (
    let queue (current, dest, prev) := k;
    let cpu (id, code, pc, r, _, inbox) := current;
    print "${tick} ${name id}@${pc} ";
    let op      := slice.get pc code;
    let current := cpu (id, code, pc, r, ready, inbox);
    match op with
      | none    -> stop (queue (current, dest, prev))
      | some 33 -> send (queue (current, dest, prev))
      | some 63 -> receive (queue (current, dest, prev))
      | some b  -> queue (execute current (u8 b), dest, prev)
  )

let stop : ring -> ring / log :=
  | queue (cpu (n, p, i, r, _, m), dest, prev) -> (
    println "halt";
    queue (cpu (n, p, i, r, halted, m), dest, prev)
  )

// Keep the same PC on a wait. Only the matching operation can wake a peer.
let send : ring -> ring / log, alloc, fail oom :=
  | queue (cpu (n, p, i, r, _, m), cpu (d, code, pc, v, state, none), prev) -> (
    print "! ${r} -> ${name d}";
    let s := match state with
      | receiving -> (
        print " wake ${name d}";
        ready
      )
      | _         -> state;
    println "";
    let dest := cpu (d, code, pc, v, s, some r);
    queue (cpu (n, p, i + 1, r, ready, m), dest, prev)
  )
  | queue (cpu (n, p, i, r, _, m), dest, prev) -> (
    println "! wait full";
    queue (cpu (n, p, i, r, sending, m), dest, prev)
  )

let receive : ring -> ring / log, alloc, fail oom :=
  | queue (cpu (n, p, i, r, _, none), dest, prev) -> (
    println "? wait empty";
    queue (cpu (n, p, i, r, receiving, none), dest, prev)
  )
  | queue (cpu (n, p, i, _, _, some value), dest, prev) -> (
    print "? r=${value}";
    let sender := match prev with
      | cpu (d, code, pc, v, sending, m) -> (
        print " wake ${name d}";
        cpu (d, code, pc, v, ready, m)
      )
      | other -> other;
    println "";
    queue (cpu (n, p, i + 1, value, ready, none), dest, sender)
  )

let execute : task -> u8 -> task / log, alloc, fail oom :=
  | t 94 -> (
    let cpu (n, p, i, r, _, m) := t;
    let target := match r with
      | 0 -> i + 1
      | _ -> 0;
    println "^ pc=${target}";
    cpu (n, p, target, r, ready, m)
  )
  | t op -> (
    let cpu (n, p, i, r, _, m) := t;
    let value := calculate op r;
    println "r=${value}";
    cpu (n, p, i + 1, value, ready, m)
  )

let calculate : u8 -> u32 -> u32 / log, alloc, fail oom :=
  | 43 r -> (
    print "+ ";
    mod (r + 1) 256
  )
  | 45 r -> (
    print "- ";
    mod (r + 255) 256
  )
  | 42 r -> (
    print "* ";
    mod (r * 2) 256
  )
  | b _  -> (
    let n := u32 b - 48;
    print "${n} ";
    n
  )

```

:::play ex-os
Playground で開く
:::

## 輪につないで実行する {#run}

`main` の文字列 `input` を編集します．`\n` ごとに改行すると次の 4 行になります．先頭の行でタイムスライスを 4 ティックに設定します．続く 3 行が順に A，B，C のプログラムです．

```text
4
?+!?+!
?*!?*!
7!+!??
```

`6 C@3 ! wait full` は，6 ティック目に C がアドレス 3 の送信命令を実行しようとして，宛先の受信箱が満杯だったことを示します．アドレスは 0 から数えます．出力の全体を見てみましょう．

```text
1 A@0 ? wait empty
2 B@0 ? wait empty
3 C@0 7 r=7
4 C@1 ! 7 -> A wake A
5 C@2 + r=8
6 C@3 ! wait full
7 A@0 ? r=7 wake C
8 A@1 + r=8
9 A@2 ! 8 -> B wake B
10 A@3 ? wait empty
11 B@0 ? r=8
12 B@1 * r=16
13 B@2 ! 16 -> C
14 B@3 ? wait empty
15 C@3 ! 8 -> A wake A
16 C@4 ? r=16
17 C@5 ? wait empty
18 A@3 ? r=8
19 A@4 + r=9
20 A@5 ! 9 -> B wake B
21 A@6 halt
22 B@3 ? r=9
23 B@4 * r=18
24 B@5 ! 18 -> C wake C
25 B@6 halt
26 C@5 ? r=18
27 C@6 halt
complete
A pc=6 r=9 halted
B pc=6 r=18 halted
C pc=6 r=18 halted
```

## 仮想 CPU のプログラムを書く {#cpu}

フル方言で書いた 1 本の Lyren プログラムで，CPU 1 基とタイマー，カーネルの動作をシミュレートします．各タスクは CPU を共有し，それぞれプログラムカウンター `pc`，1 バイトのレジスター `r`，実行状態，受信箱を持ちます．ホスト上でタスクごとにスレッドを作ることはありません．ハードウェア割り込みやメモリー保護もありません．

タイムスライスは 1 から 9 ティックの間で選びます．各タスクの行には空白を入れずに 1 から 16 個の命令を書きます．`pc` と `r` の初期値はどちらも 0 です．

- 数字はその値を `r` に入れます．`+` は 1 を足し，`-` は 1 を引き，`*` は 2 倍にします．計算結果は 256 を法として折り返します．
- `^` は `r` が 0 以外ならアドレス 0 に戻り，0 なら次の命令に進みます．
- `!` は A → B → C → A の順で次のタスクに `r` の値をコピーして送ります．
- `?` は自分の受信箱から 1 バイトを取り出して `r` に入れます．

`pc` がプログラムの末尾に達すると，`slice.get` は `none` を返し，タスクが終了します．命令の `0` はレジスターに 0 を入れます．受信箱にも 0 を入れられます．受け取る側は `some 0` と，空を表す `none` を区別できます．

`queue (a, b, c)` では，先頭のタスクは 2 番目のタスクに送り，3 番目のタスクから受け取ります．`queue (b, c, a)` と順送りにすると，送信先も送信元も変えずに B から実行可能なタスクを探せます．

## 送信待ちのタスクを追う {#wake}

命令の実行を 1 回試すたびに，待ちに入る場合も終了する場合も 1 ティック進みます．タスクが待ちに入るか，終了するか，タイムスライスを使い切ると，`pick` が次のタスクから順に輪をたどって実行可能なタスクを探します．待ちが解けたタスクは次の選択の候補に入ります．4 ティック目に A の待ちが解けても，C は実行を続けます．

6 ティック目には，C のレジスターに 8 が，A の受信箱に 7 が残っています．送信できなかった C の `pc` は 3 のままです．7 ティック目に A が 7 を取り出すと，受信箱に空きができて C の待ちが解けます．C が同じ送信命令をもう一度実行するのは 15 ティック目です．16 ティック目と 26 ティック目に C が受け取る応答を追うと，最初に 16 を受け取った C のレジスターに最後は 18 が残る理由がわかります．

## タイムスライスを変える {#experiment}

`input` の先頭の数字だけを `1` に変えます．今度も C は受信箱が空くのを待つでしょうか．A が最初に受信箱を読むのは何ティック目か予想してみましょう．

:::answer 答えを確認する
C が 7 を送った直後の 5 ティック目に A が 7 を取り出します．8 ティック目に C が 8 を送るときには，もう空きがあります．実行は 25 ティックで終わり，3 つのレジスターの最終値は同じです．
:::

## 仮想マシンを止める {#stop}

`input` を `"4\n?\n?\n?\n"` に変えてみましょう．3 つのタスクがすべてアドレス 0 で待ちに入ります．実行可能なタスクがなく，待っているタスクが残っていると，カーネルは `deadlock` と表示します．すべてのタスクが終了していれば `complete` と表示します．

次に A の行を `1^` に変えます．A は何度でも先頭に戻って 1 を読み込むので，36 ティックたっても実行を続けられます．ここでカーネルは `tick limit` と各タスクの保存済みの状態を表示します．

## 参照資料 {#sources}

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md)
:::
