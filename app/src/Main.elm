module Main exposing (main)

{-| アプリ全体の配線を行うモジュール。

The Elm Architecture(TEA)の 4 点セット:

  - Model : アプリの全状態
  - Msg : 起こりうる出来事の一覧
  - update : 出来事を受けて次の状態を作る
  - view : 状態から画面を作る

ロジックの本体は Card / Judge / Storage に分離してあり、
Main は「つなぐこと」に専念する。

-}

import Array exposing (Array)
import Browser
import Card exposing (Card)
import Html exposing (Html, button, div, footer, h1, header, main_, p, span, text)
import Html.Attributes exposing (class, classList, type_)
import Html.Events exposing (onClick)
import Json.Decode as Decode
import Judge exposing (Status(..))
import Ports
import Random
import Storage
import Task
import Time



-- MAIN


main : Program Decode.Value Model Msg
main =
    Browser.element
        { init = init
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.none
        }



-- MODEL


{-| アプリの全状態。

`status`(通常/リーチ/ビンゴ)は持たないことに注意。
punched から計算できる「導出状態」なので、
持つと盤面との食い違いバグの原因になる。

-}
type alias Model =
    { grid : Card
    , punched : Array Bool
    , createdAt : String
    , confirmingReset : Bool
    , celebrating : Bool
    }


emptyPunched : Array Bool
emptyPunched =
    Array.repeat 25 False


{-| 起動処理。JS から渡された flags(保存データ or null)を検証し、

  - 復元できれば → そのまま再開(リロードしても同じカード)
  - できなければ → 新しいカードを作る

-}
init : Decode.Value -> ( Model, Cmd Msg )
init flags =
    case Decode.decodeValue Storage.decoder flags of
        Ok saved ->
            ( { grid = saved.grid
              , punched = saved.punched
              , createdAt = saved.createdAt
              , confirmingReset = False
              , celebrating = False
              }
            , Cmd.none
            )

        Err _ ->
            ( { grid = Array.empty
              , punched = emptyPunched
              , createdAt = ""
              , confirmingReset = False
              , celebrating = False
              }
            , newCardCmds
            )


{-| 「新しいカードを作って」「現在時刻を教えて」の 2 つの依頼をまとめる。

どちらも副作用なのでランタイムへの依頼(Cmd)になり、
結果は GotCard / GotTime という Msg で戻ってくる。

-}
newCardCmds : Cmd Msg
newCardCmds =
    Cmd.batch
        [ Random.generate GotCard Card.generator
        , Task.perform GotTime Time.now
        ]



-- UPDATE


{-| このアプリで起こりうる出来事のすべて。

この型を見れば「何ができるアプリか」が一覧できる。

-}
type Msg
    = CellTapped Int
    | GotCard Card
    | GotTime Time.Posix
    | ResetRequested
    | ResetCancelled
    | ResetConfirmed
    | CelebrationDismissed


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        CellTapped index ->
            let
                statusBefore =
                    Judge.status model.punched

                punched =
                    toggle index model.punched

                statusAfter =
                    Judge.status punched

                -- 「ビンゴでない状態 → ビンゴ」の遷移だけ演出を出す(FR-05)
                becameBingo =
                    case ( statusBefore, statusAfter ) of
                        ( Bingo _, _ ) ->
                            False

                        ( _, Bingo _ ) ->
                            True

                        _ ->
                            False

                newModel =
                    { model | punched = punched, celebrating = becameBingo }
            in
            ( newModel, save newModel )

        GotCard grid ->
            let
                newModel =
                    { model
                        | grid = grid
                        , punched = emptyPunched
                        , celebrating = False
                    }
            in
            ( newModel, save newModel )

        GotTime posix ->
            let
                newModel =
                    { model | createdAt = toIso posix }
            in
            ( newModel, save newModel )

        ResetRequested ->
            ( { model | confirmingReset = True }, Cmd.none )

        ResetCancelled ->
            ( { model | confirmingReset = False }, Cmd.none )

        ResetConfirmed ->
            ( { model | confirmingReset = False }, newCardCmds )

        CelebrationDismissed ->
            ( { model | celebrating = False }, Cmd.none )


{-| index 番目のマスの開閉を反転する。

Array.get は Maybe を返すので、範囲外はコンパイル時点で
考慮を強制される(そのまま返して何もしない)。

-}
toggle : Int -> Array Bool -> Array Bool
toggle index punched =
    case Array.get index punched of
        Just isPunched ->
            Array.set index (not isPunched) punched

        Nothing ->
            punched


{-| 現在の状態を JS へ送って localStorage に保存してもらう(FR-03)。

起動直後はカード生成(GotCard)と時刻取得(GotTime)が
別々に届くため、盤面がまだ空のうちに保存しないようガードする。

-}
save : Model -> Cmd msg
save model =
    if Array.length model.grid == 25 then
        Ports.saveState
            (Storage.encode
                { createdAt = model.createdAt
                , grid = model.grid
                , punched = model.punched
                }
            )

    else
        Cmd.none


{-| Posix 時刻を ISO8601 風の文字列(UTC)にする。
-}
toIso : Time.Posix -> String
toIso posix =
    let
        pad =
            String.fromInt >> String.padLeft 2 '0'
    in
    String.fromInt (Time.toYear Time.utc posix)
        ++ "-"
        ++ pad (monthToInt (Time.toMonth Time.utc posix))
        ++ "-"
        ++ pad (Time.toDay Time.utc posix)
        ++ "T"
        ++ pad (Time.toHour Time.utc posix)
        ++ ":"
        ++ pad (Time.toMinute Time.utc posix)
        ++ ":"
        ++ pad (Time.toSecond Time.utc posix)
        ++ "Z"


{-| Month は数字ではなくカスタム型なので、明示的に変換する。

12 パターンすべて書かないとコンパイルエラー。
「書き漏らし」がありえない。

-}
monthToInt : Time.Month -> Int
monthToInt month =
    case month of
        Time.Jan ->
            1

        Time.Feb ->
            2

        Time.Mar ->
            3

        Time.Apr ->
            4

        Time.May ->
            5

        Time.Jun ->
            6

        Time.Jul ->
            7

        Time.Aug ->
            8

        Time.Sep ->
            9

        Time.Oct ->
            10

        Time.Nov ->
            11

        Time.Dec ->
            12



-- VIEW


{-| Model から画面全体を組み立てる。

view は「Model を受け取って Html を返すだけの純粋な関数」。
DOM を直接いじる場所はどこにもない。

-}
view : Model -> Html Msg
view model =
    div [ class "app" ]
        [ viewHeader (Judge.status model.punched)
        , viewBoard model
        , viewFooter
        , viewIf model.confirmingReset viewResetDialog
        , viewIf model.celebrating viewCelebration
        ]


viewHeader : Status -> Html Msg
viewHeader currentStatus =
    let
        ( statusClass, statusText ) =
            statusBadge currentStatus
    in
    header [ class "app__header" ]
        [ div [ class "app__title" ]
            [ h1 [] [ text "BINGO" ]
            , p [ class "app__note" ] [ text "中央FREEなし・タップで穴あけ" ]
            ]
        , div [ class ("status status--" ++ statusClass) ]
            [ text statusText ]
        ]


{-| Status を「CSS クラス名」と「表示文言」に変換する。

case が 3 パターンすべてを網羅していることを
コンパイラが保証してくれる。

-}
statusBadge : Status -> ( String, String )
statusBadge currentStatus =
    case currentStatus of
        Playing ->
            ( "playing", "通常" )

        Reach n ->
            ( "reach"
            , if n > 1 then
                "リーチ ×" ++ String.fromInt n

              else
                "リーチ"
            )

        Bingo n ->
            ( "bingo"
            , if n > 1 then
                "BINGO! ×" ++ String.fromInt n

              else
                "BINGO!"
            )


viewBoard : Model -> Html Msg
viewBoard model =
    main_ [ class "board" ]
        [ div [ class "board__labels" ]
            (List.map viewColumnLabel Card.columnLabels)
        , div [ class "board__grid" ]
            (model.grid
                |> Array.toList
                |> List.indexedMap (viewCell model.punched)
            )
        ]


viewColumnLabel : String -> Html Msg
viewColumnLabel label =
    div [ class "board__label" ] [ text label ]


{-| マス 1 個。開閉は classList で表現し、見た目は CSS に任せる。
-}
viewCell : Array Bool -> Int -> Int -> Html Msg
viewCell punched index number =
    let
        isPunched =
            Array.get index punched == Just True
    in
    button
        [ type_ "button"
        , class "cell"
        , classList [ ( "cell--punched", isPunched ) ]
        , onClick (CellTapped index)
        ]
        [ span [ class "cell__number" ] [ text (String.fromInt number) ] ]


viewFooter : Html Msg
viewFooter =
    footer [ class "app__footer" ]
        [ button
            [ type_ "button"
            , class "reset-button"
            , onClick ResetRequested
            ]
            [ text "カードをリセット" ]
        ]


{-| リセット確認ダイアログ(FR-06)。

「ダイアログが出ているか」も Model の一部
(confirmingReset)なので、window.confirm は使わない。

-}
viewResetDialog : Html Msg
viewResetDialog =
    div [ class "overlay" ]
        [ div [ class "dialog" ]
            [ p [ class "dialog__message" ] [ text "カードを作り直しますか?" ]
            , p [ class "dialog__caution" ]
                [ text "いまの穴あけ状態は消えて、元に戻せません。" ]
            , div [ class "dialog__actions" ]
                [ button
                    [ type_ "button"
                    , class "dialog__button"
                    , onClick ResetCancelled
                    ]
                    [ text "やめる" ]
                , button
                    [ type_ "button"
                    , class "dialog__button dialog__button--danger"
                    , onClick ResetConfirmed
                    ]
                    [ text "リセットする" ]
                ]
            ]
        ]


{-| 初回ビンゴの演出(FR-05)。紙吹雪の動きは CSS アニメーション。
-}
viewCelebration : Html Msg
viewCelebration =
    div
        [ class "overlay overlay--celebration"
        , onClick CelebrationDismissed
        ]
        (div [ class "celebration" ]
            [ div [ class "celebration__text" ] [ text "BINGO!" ]
            , p [ class "celebration__hint" ] [ text "タップして閉じる" ]
            ]
            :: List.repeat 12 viewConfettiPiece
        )


viewConfettiPiece : Html Msg
viewConfettiPiece =
    span [ class "confetti" ] []


{-| 条件付き描画のヘルパー。false なら空テキスト(何も描かない)。
-}
viewIf : Bool -> Html msg -> Html msg
viewIf visible content =
    if visible then
        content

    else
        text ""
