# スライスと境界の証明

ローカルの full 方言で、2 バイトの長さフィールドを読み取ります。ひとつのガードを使って、どの位置を読めるか検査器に示します。

## 2 バイトのヘッダー {#section-1}

呼び出し側は配列の一部分を貸し出します。`ref (slice u8)` を受け取る関数は、その範囲を読み取れます。戻り値を `option u16` にすると、長さが 0 の場合とヘッダーが短くて読めない場合を区別できます。

```lyren
let length : ref (slice u8) -> option u16 :=
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

入力が `[1, 44, 7, 9]` なら、先頭の 2 バイトを読めます。1 を 8 ビット左にずらして 44 とビット OR を取ると 300 です。これはヘッダーに書かれた長さです。後続のデータが本当に 300 バイトあるかどうかは、別途検査する必要があります。

## 証明が足りない場所を探す {#section-2}

ツールチェーンのビルド後、リポジトリのルートで次のコマンドを実行します。最初の例は 4 バイト全体と先頭 1 バイトのそれぞれで関数を呼びます。次の例は意図的に検査に失敗します。

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" check lyren/compiler/examples/next/reject/frames.lyr
```

後者ではガードを `1 ≤ slice.len xs` に弱めています。長さ 1 のスライスでも条件が成立しますが、添字 1 は存在しません。N30 が 2 回目の読み取りを指す理由です。元のガードなら各読み取りの境界検査を省けます。ブラウザの S0 では、アクセス時に境界を検査します。

## 参照資料 {#section-3}

:::sources
[frames.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
