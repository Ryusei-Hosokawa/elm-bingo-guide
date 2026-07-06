module Card exposing (Card, columnLabels, columnRange, generator)

{-| ビンゴカードの生成を担当するモジュール。

仕様(FR-01):

  - 75球ルール。5×5 の 25 マス全てに数字を置く(中央 FREE なし)
  - 列の範囲は B:1-15 / I:16-30 / N:31-45 / G:46-60 / O:61-75
  - 各列は 15 個の候補から 5 個を重複なしでランダムに選ぶ

-}

import Array exposing (Array)
import Random


{-| カード本体。行優先(row-major)で並んだ 25 個の数字。

インデックスとマスの対応: `index = row * 5 + col`

-}
type alias Card =
    Array Int


{-| 画面上部に表示する列ラベル。
-}
columnLabels : List String
columnLabels =
    [ "B", "I", "N", "G", "O" ]


{-| 列番号(0〜4)から、その列に置ける数字の候補リストを返す。

例: `columnRange 0 == [1, 2, ..., 15]`、`columnRange 4 == [61, ..., 75]`

-}
columnRange : Int -> List Int
columnRange col =
    List.range (col * 15 + 1) (col * 15 + 15)


{-| カード 1 枚分の Generator(乱数の設計図)。

「5 列それぞれで 15 個から 5 個選ぶ」→「列優先を行優先に並べ替える」
という 2 段階で組み立てる。

-}
generator : Random.Generator Card
generator =
    List.range 0 4
        |> List.map (\col -> pick 5 (columnRange col))
        |> sequence
        |> Random.map toRowMajor


{-| リストから n 個を重複なしでランダムに選ぶ Generator。

再帰で「1 個選ぶ → 残りから (n-1) 個選ぶ」を繰り返す。
選んだ要素を候補から取り除くので、重複は構造的に起きない。

-}
pick : Int -> List a -> Random.Generator (List a)
pick n items =
    if n <= 0 || List.isEmpty items then
        Random.constant []

    else
        Random.int 0 (List.length items - 1)
            |> Random.andThen
                (\index ->
                    case List.drop index items of
                        chosen :: _ ->
                            let
                                rest =
                                    List.take index items ++ List.drop (index + 1) items
                            in
                            Random.map (\others -> chosen :: others) (pick (n - 1) rest)

                        [] ->
                            -- index は必ずリスト内を指すのでここには来ないが、
                            -- コンパイラに「全ケース処理済み」を示すために書く
                            Random.constant []
                )


{-| Generator のリストを「リストを作る 1 つの Generator」にまとめる。

`List (Generator a) -> Generator (List a)`
畳み込み(foldr)と Random.map2 だけで書ける。

-}
sequence : List (Random.Generator a) -> Random.Generator (List a)
sequence generators =
    List.foldr (Random.map2 (::)) (Random.constant []) generators


{-| 列優先の 5 列(各 5 個)を、行優先の 25 マスに並べ替える。

`columns` は [B列の5個, I列の5個, N列, G列, O列]。
画面は行ごとに描画するので、保存形式も行優先に統一する。

-}
toRowMajor : List (List Int) -> Card
toRowMajor columns =
    List.range 0 24
        |> List.map
            (\index ->
                let
                    row =
                        index // 5

                    col =
                        modBy 5 index
                in
                columns
                    |> List.drop col
                    |> List.head
                    |> Maybe.andThen (\column -> column |> List.drop row |> List.head)
                    |> Maybe.withDefault 0
            )
        |> Array.fromList
