# 社内ビンゴ(Elm実装)

スマホブラウザ用ビンゴカードアプリ。詳しい解説は 1 つ上の階層の `index.html`(学習ガイド)を参照。

## すぐ動かす

`index.html` をブラウザで開くだけ(コンパイル済み `elm.js` 同梱)。
localStorage を確実に使うならローカルサーバー経由を推奨:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## ソースを書き換えたら

```bash
elm make src/Main.elm --optimize --output=elm.js
```

初回はElmが依存パッケージを自動取得します(要ネットワーク)。

## 構成

| パス | 内容 |
|---|---|
| `src/Main.elm` | TEAの配線(init / update / view) |
| `src/Card.elm` | カード生成(FR-01) |
| `src/Judge.elm` | 12ライン判定(FR-04) |
| `src/Storage.elm` | 保存スキーマのencode/decode(FR-03) |
| `src/Ports.elm` | JS境界のport宣言 |
| `src/Verify.elm` | 開発用ロジック検証ワーカー(配布不要) |
| `index.html` | マウント + localStorageグルーJS |
| `style.css` | モバイル専用UI(TokyoNight) |

## ロジック検証(任意)

```bash
elm make src/Verify.elm --output=verify.js
node -e 'const{Elm}=require("./verify.js");Elm.Verify.init().ports.report.subscribe(s=>console.log(s));'
# → OK: all checks passed (300 random cards)
```
