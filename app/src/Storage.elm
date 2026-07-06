module Storage exposing (Saved, decoder, encode)

{-| localStorage に保存する状態の「かたち」を定義するモジュール(FR-03)。

保存スキーマ(キー: `bingo-card-v1`):

    {
      "version": 1,
      "createdAt": "2026-07-06T12:34:56Z",
      "grid": [3, 22, 41, ...],      // number × 25(行優先)
      "punched": [false, true, ...]  // boolean × 25
    }

実際の読み書きは JS(index.html)が行い、
このモジュールは JSON ⇄ Elm の値 の変換と検証だけを担当する。

-}

import Array exposing (Array)
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


{-| 保存・復元する状態。Model のうち永続化したい部分だけを抜き出したもの。
-}
type alias Saved =
    { createdAt : String
    , grid : Array Int
    , punched : Array Bool
    }


{-| スキーマのバージョン。将来形式を変えるときに互換判定に使う。
-}
currentVersion : Int
currentVersion =
    1


{-| Saved を JSON 値に変換する(保存時)。
-}
encode : Saved -> Encode.Value
encode saved =
    Encode.object
        [ ( "version", Encode.int currentVersion )
        , ( "createdAt", Encode.string saved.createdAt )
        , ( "grid", Encode.array Encode.int saved.grid )
        , ( "punched", Encode.array Encode.bool saved.punched )
        ]


{-| JSON 値を検証しながら Saved に変換する(復元時)。

バージョン不一致・フィールド欠落・型違い・長さ不正は
すべて「デコード失敗」になり、呼び出し側(Main.init)が
新規カード発行にフォールバックする。
壊れたデータで起動不能になることが構造的にない。

-}
decoder : Decoder Saved
decoder =
    Decode.field "version" Decode.int
        |> Decode.andThen
            (\version ->
                if version == currentVersion then
                    Decode.map3 Saved
                        (Decode.field "createdAt" Decode.string)
                        (Decode.field "grid" (Decode.array Decode.int)
                            |> Decode.andThen (exactLength 25)
                        )
                        (Decode.field "punched" (Decode.array Decode.bool)
                            |> Decode.andThen (exactLength 25)
                        )

                else
                    Decode.fail
                        ("未対応の保存バージョンです: "
                            ++ String.fromInt version
                        )
            )


{-| 配列の長さがちょうど n であることを検証するデコーダ。
-}
exactLength : Int -> Array a -> Decoder (Array a)
exactLength n array =
    if Array.length array == n then
        Decode.succeed array

    else
        Decode.fail
            ("長さが "
                ++ String.fromInt n
                ++ " であるべきところ "
                ++ String.fromInt (Array.length array)
                ++ " でした"
            )
