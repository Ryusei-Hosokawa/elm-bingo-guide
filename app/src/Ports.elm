port module Ports exposing (saveState)

{-| JavaScript との境界(ports)をひとつのモジュールに集約する。

このアプリの外向き通信は「状態を localStorage に保存して」という
依頼ひとつだけ。Elm は localStorage に直接触れないので、
実際の書き込みは index.html 側の JS が担当する。

-}

import Json.Encode as Encode


{-| 保存したい状態(JSON 値)を JS へ送る。

`Cmd msg` を返すだけで、実行するのは Elm ランタイム。
「何をするか」と「いつ実行するか」が分離されている。

-}
port saveState : Encode.Value -> Cmd msg
