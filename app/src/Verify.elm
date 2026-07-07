port module Verify exposing (main)

{-| ロジック検証用ワーカー(開発時のみ使用、配布物には含めない)。

  - Card: 300枚生成し、25マス・列範囲・列内重複なしを検証
  - Judge: 既知のパターンで Playing / Reach / Bingo 判定を検証
  - Storage: encode → decode の往復と不正データの拒否を検証

-}

import Array exposing (Array)
import Card
import Json.Decode as Decode
import Judge exposing (Status(..))
import Platform
import Random
import Storage


port report : String -> Cmd msg


type alias Model =
    ()


type Msg
    = GotCards (List Card.Card)


main : Program () Model Msg
main =
    Platform.worker
        { init =
            \_ ->
                ( ()
                , Random.generate GotCards (Random.list 300 Card.generator)
                )
        , update = update
        , subscriptions = \_ -> Sub.none
        }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        GotCards cards ->
            let
                errors =
                    judgeErrors
                        ++ storageErrors
                        ++ List.concatMap cardErrors cards
            in
            ( model
            , report
                (if List.isEmpty errors then
                    "OK: all checks passed ("
                        ++ String.fromInt (List.length cards)
                        ++ " random cards)"

                 else
                    "NG:\n" ++ String.join "\n" (List.take 20 errors)
                )
            )



-- CARD


cardErrors : Card.Card -> List String
cardErrors card =
    (if Array.length card /= 25 then
        [ "card length /= 25" ]

     else
        []
    )
        ++ List.concatMap (columnErrors card) (List.range 0 4)


columnErrors : Card.Card -> Int -> List String
columnErrors card col =
    let
        values =
            List.range 0 4
                |> List.filterMap (\row -> Array.get (row * 5 + col) card)

        lo =
            col * 15 + 1

        hi =
            col * 15 + 15

        label =
            "col " ++ String.fromInt col
    in
    (if List.length values /= 5 then
        [ label ++ ": missing cells" ]

     else
        []
    )
        ++ (if List.all (\v -> lo <= v && v <= hi) values then
                []

            else
                [ label ++ ": value out of range" ]
           )
        ++ (if List.length (unique values) == List.length values then
                []

            else
                [ label ++ ": duplicated values" ]
           )


unique : List comparable -> List comparable
unique values =
    List.foldl
        (\v acc ->
            if List.member v acc then
                acc

            else
                v :: acc
        )
        []
        values



-- JUDGE


judgeErrors : List String
judgeErrors =
    List.concat
        [ expect "empty board" [] Playing
        , expect "row0 4/5" [ 0, 1, 2, 3 ] (Reach 1)
        , expect "row0 5/5" [ 0, 1, 2, 3, 4 ] (Bingo 1)
        , expect "diagonal 4/5" [ 0, 6, 12, 18 ] (Reach 1)
        , expect "anti-diagonal 5/5" [ 4, 8, 12, 16, 20 ] (Bingo 1)
        , expect "row0 + col0" [ 0, 1, 2, 3, 4, 5, 10, 15, 20 ] (Bingo 2)
        , expect "double reach" [ 0, 1, 2, 3, 5, 6, 7, 8 ] (Reach 2)
        , expect "center only" [ 12 ] Playing
        , expect "full board" (List.range 0 24) (Bingo 12)
        ]


expect : String -> List Int -> Status -> List String
expect label indexes expected =
    let
        got =
            Judge.status (punchedFrom indexes)
    in
    if got == expected then
        []

    else
        [ "judge " ++ label ++ ": unexpected status" ]


punchedFrom : List Int -> Array Bool
punchedFrom indexes =
    List.foldl
        (\index acc -> Array.set index True acc)
        (Array.repeat 25 False)
        indexes



-- STORAGE


storageErrors : List String
storageErrors =
    let
        saved =
            { createdAt = "2026-07-06T00:00:00Z"
            , grid = Array.fromList (List.range 1 25)
            , punched = punchedFrom [ 0, 12, 24 ]
            }

        roundTrip =
            case Decode.decodeValue Storage.decoder (Storage.encode saved) of
                Ok got ->
                    if got == saved then
                        []

                    else
                        [ "storage: round-trip mismatch" ]

                Err _ ->
                    [ "storage: decode failed on valid data" ]

        badRejected =
            case
                Decode.decodeValue Storage.decoder
                    (Storage.encode { saved | grid = Array.fromList [ 1, 2, 3 ] })
            of
                Ok _ ->
                    [ "storage: invalid grid length accepted" ]

                Err _ ->
                    []
    in
    roundTrip ++ badRejected
