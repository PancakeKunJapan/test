# 開発メモ

## ローカルで開く

ファイルをダブルクリックで開くと、json を読めません。

- **VS Code**: 「Live Server」で `index.html` を開く
- **Python**: このフォルダで `python -m http.server 8000 --bind 127.0.0.1` → `http://localhost:8000/`

## パス

- `menu.js` は、自分の場所を基準に、各ページへのリンクを作ります。ページを増やすときは、`menu.js` の一覧に足してください。
- `rating/rating.html` は `../constlist/style.css` を読み込みます。
- `rating/rating.js` は `../constlist/songs/songs.json`（と、あれば `music-ex.json`）を読み込みます。
- root 直下のファイルを別の場所に動かすときは、`menu.js` のリンクと、上の2つのパスを直します。

## 楽曲データの更新

```
python update_songs.py --dir constlist/songs           # 確認だけ
python update_songs.py --dir constlist/songs --write   # 保存
```

新しいバージョンが出たら、スクリプト内の `VERSIONS` に1行足してください。レート計算の「新曲枠」は、songs.json の追加日から、新しい2バージョンを自動で選びます。

## レート計算の構成

- `rating-import.js` の `maitoolBookmarklet(cfg)` が、ブックマークの本体です。`toString()` で文字列にして、`rating.js` が `javascript:` のコードを作ります。
  - 注意: 関数の中には、`//` のコメントと `%` を書かないでください（コードを1行にするため、URL に入ったときに壊れるため）。
  - 外側の変数は使えません。設定は `cfg`（url・連絡先・エラー文）で渡します。
- 受け渡しは `postMessage` です。計算ページは、`https://maimaidx.jp` からのメッセージだけを受け取ります。
- `rating.js` の `ERRORS` が、エラーの解消方法です。ポップアップ（取り込み側・計算ページ側）の両方に使います。連絡先は `CONTACT` です。
- `rating-image.js` が、canvas で画像を作ります。プレイヤーの画像は、ブックマーク側で data URL にして渡します（canvas を汚さないため）。
- プレイヤー情報の読み取り（`getPlayer`）は、`.name_block` `.rating_block` `.trophy_block` と、`icon` / `plate` / `frame` を含む画像のURLを探します。maimai NET の作りが変わったら、ここを直します。
- 保存先（localStorage）: `maitool_rating_history_v1`（記録）、`maitool_rating_settings_v1`（表示設定）、`maitool_player_v1`（プレイヤー情報）。
