# Elm × ビンゴ 完全ガイド

純粋関数型言語 **Elm** を基礎文法ゼロから学び、実際に動くスマホ向けビンゴカードアプリを 1 から 10 まで理解するための学習サイト+実装一式です。

- **全13章の解説サイト** — 基礎編(文法・型・TEA・JSON/Ports)→ 実装解説編(実コード全行を1行ずつ)
- **動くアプリ同梱** — コンパイル済み `elm.js` 入り。ビルドなしでそのまま遊べます
- **インタラクティブ・ウィジェット** — 12ライン判定・乱数生成・JSONデコーダなどをボタン操作で体感(全9種)
- 依存ゼロの静的サイト(バニラJS/CSS・TokyoNightテーマ・モバイルファースト)

## クイックスタート

### 解説サイトを読む

```bash
git clone <このリポジトリ>
cd elm-bingo-guide

# index.html をブラウザで開くだけでOK。サーバー経由ならこちら:
python3 -m http.server 8000
# → http://localhost:8000
```

### アプリを遊ぶ

`app/index.html` を開くだけ(コンパイル済み `elm.js` 同梱)。localStorage を確実に使うためローカルサーバー経由を推奨します。

### アプリを改造する

```bash
npm install -g elm          # Elm 0.19.1
cd app
elm make src/Main.elm --optimize --output=elm.js
```

詳細な手順・デプロイ方法(Cloudflare Workers)は解説サイトの[第13章](pages/13-build-deploy.html)にあります。

## リポジトリ構成

```
elm-bingo-guide/
├── index.html            # 解説サイトのトップ(学習マップ・全章目次)
├── pages/                # 全13章
│   ├── 01-intro.html     # Elmと教材の全体像
│   ├── 02〜06            # 基礎編: 文法 / 型 / コレクション / TEA / JSON・Ports
│   └── 07〜13            # 実装解説編: 設計 / Card / Judge / Storage / Main / UI / ビルドと公開
├── assets/
│   ├── style.css         # 共通テーマ(TokyoNight・レスポンシブ)
│   ├── site.js           # ナビ・自前シンタックスハイライト・コードコピー
│   └── interactive.js    # 章別インタラクティブ・ウィジェット(依存ゼロ)
└── app/                  # ビンゴアプリ本体(Elm 0.19.1)
    ├── src/              # Main / Card / Judge / Storage / Ports (+ 検証用 Verify)
    ├── index.html        # マウント + localStorage グルーJS(約20行)
    ├── style.css         # アプリのモバイル専用UI
    ├── elm.js            # ビルド済み成果物
    └── README.md         # アプリ単体の説明
```

## アプリの仕様(要約)

社内イベント用に要件定義したビンゴカードアプリのElm実装です。

| 項目 | 内容 |
|---|---|
| カード | 標準75球・5×5・**中央FREEなし**(列範囲 B:1-15 / I:16-30 / N:31-45 / G:46-60 / O:61-75) |
| 操作 | マスをタップして穴あけ(再タップで取消)。番号抽選は外部の抽選アプリを想定 |
| 判定 | 12ライン(縦5・横5・斜め2)を自動監視し、リーチ / BINGO! を表示。初回ビンゴで演出 |
| 保存 | localStorage に保存。リロード・再訪で同じカード・同じ穴あけを復元 |
| UI | スマホ専用(タップ領域44px以上・`100dvh`・セーフエリア対応) |

## 品質

- 本体5モジュールは **elm-format 0.8.8 `--validate` 合格**
- カード生成(ランダム300枚の列範囲・重複制約)・12ライン判定(9パターン)・保存の往復は `app/src/Verify.elm`(Platform.worker)による自動検証済み
- 解説サイトはHTML構造・全リンク/アンカー整合・掲載コードとソースの一致・ウィジェット動作(jsdom)を機械検証済み

## 補足

- 解説サイトの掲載コードは読みやすさのため短い定義を「`=` の同一行」に詰めて表示しています。ソース本体は elm-format 標準のままです(詳細は第1章の注記)
- 純粋な静的サイトなので、GitHub Pages(Settings → Pages → ブランチ公開)でもそのままホストできます
- ライセンスは未設定です。公開範囲に応じて `LICENSE` を追加してください
