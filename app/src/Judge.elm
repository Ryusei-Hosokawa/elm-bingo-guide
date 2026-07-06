module Judge exposing (Status(..), lines, status)

{-| リーチ・ビンゴの自動判定を担当するモジュール(FR-04)。

ポイント: 判定に必要なのは「どのマスが開いているか」だけ。
マスに書かれた数字は判定に一切関係しないので、
このモジュールは `Array Bool` しか受け取らない。

-}

import Array exposing (Array)


{-| ゲームの状態。数字ではなく「意味」を型にする。

  - `Playing` : まだリーチもビンゴもない
  - `Reach n` : あと 1 マスで揃うラインが n 本ある
  - `Bingo n` : 揃ったラインが n 本ある

-}
type Status
    = Playing
    | Reach Int
    | Bingo Int


{-| 監視対象の 12 ライン。各ラインはマスのインデックス 5 つ。

行 5 本 + 列 5 本 + 対角 2 本。
インデックスは行優先(`index = row * 5 + col`)。

-}
lines : List (List Int)
lines =
    let
        rows =
            List.range 0 4
                |> List.map (\row -> List.map (\col -> row * 5 + col) (List.range 0 4))

        columns =
            List.range 0 4
                |> List.map (\col -> List.map (\row -> row * 5 + col) (List.range 0 4))

        diagonals =
            [ [ 0, 6, 12, 18, 24 ]
            , [ 4, 8, 12, 16, 20 ]
            ]
    in
    rows ++ columns ++ diagonals


{-| 開いたマスの配置から現在のステータスを導出する。

Model には保存しない「導出状態」。保存すると盤面と食い違う
バグの温床になるので、必要になるたびに計算する。

-}
status : Array Bool -> Status
status punched =
    let
        counts =
            List.map (countPunched punched) lines

        bingoCount =
            counts |> List.filter (\count -> count == 5) |> List.length

        reachCount =
            counts |> List.filter (\count -> count == 4) |> List.length
    in
    if bingoCount > 0 then
        Bingo bingoCount

    else if reachCount > 0 then
        Reach reachCount

    else
        Playing


{-| 1 ラインの中で開いているマスの数を数える。
-}
countPunched : Array Bool -> List Int -> Int
countPunched punched line =
    line
        |> List.filter (\index -> Array.get index punched == Just True)
        |> List.length
