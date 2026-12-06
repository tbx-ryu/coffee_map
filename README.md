# 全国スペシャルティコーヒー巡りマップ (Coffee Map Japan)

日本全国のスペシャルティコーヒー店舗を地図と一覧で閲覧し、Googleフォーム経由で記録した個人の訪問ログを自動反映する静的Webアプリケーションです。

## 公開サイト（GitHub Pages）

- **URL**: https://tbx-ryu.github.io/coffee_map/

## 主な機能

- **インタラクティブ全国マップ（APIキー不要）**
  - デフォルトで **国土地理院 淡色地図** を表示し、右上の切替ボタンから **OpenStreetMap 標準** に変更可能
  - `Leaflet.markercluster` により、全国の店舗数が増えても視認性を保つクラスタリング表示に対応
  - 訪問済み（緑）／未訪問（テラコッタ）／休業・閉店（グレー）でピンを色分け
  - 表示中店舗への全体フィットおよび現在地移動に対応
- **Googleフォーム・スプレッドシート連携**
  - Googleスプレッドシートの公開CSVを `PapaParse` で読み込み、店舗ID先頭ルール（例：`1: KOFFEE MAMEYA -Kakeru-`）で自動結合
  - 訪問済み店舗数・制覇都道府県数（/47）・総訪問回数をリアルタイム集計
  - 店舗詳細および地図ポップアップの「この店の訪問記録を追加」ボタンから、店舗が事前選択されたGoogleフォームを起動可能
  - 設定前の動作確認用に、画面内のガイドモーダルからサンプル訪問ログ（デモモード）のプレビューが可能
- **検索・絞り込み・レスポンシブ対応**
  - 店名・エリア・住所・受賞歴・特徴・タグを対象としたリアルタイム検索
  - 訪問ステータス（すべて／訪問済み／未訪問）、地方別47都道府県セレクト、タグチップ、並び替え、休業・閉店店舗の表示切替
  - PC（左サイドバー＋右地図）およびスマートフォン（地図メイン＋開閉式ボトムシート）の両方に対応

## 技術スタック

- **フロントエンド**: HTML5 / CSS3 / Vanilla JavaScript (ES6+)（ビルド不要）
- **地図**: [Leaflet.js](https://leafletjs.com/) + [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster)（CDN）
- **地図タイル**: 国土地理院 淡色地図 / OpenStreetMap 標準
- **CSVパーサー**: [PapaParse](https://www.papaparse.com/)（CDN）
- **ホスティング**: GitHub Pages

## ディレクトリ構成

```text
.
├── index.html                 # メインHTML
├── css/
│   └── style.css              # スタイルシート（PC・モバイル対応）
├── js/
│   ├── config.js              # 外部URL設定（公開CSV URL・GoogleフォームURL等）
│   └── app.js                 # 地図描画・データ結合・UI制御ロジック
├── data/
│   └── stores.json            # 全国店舗マスタデータ
├── spec.md                    # 実装仕様書
├── template_googleform.md     # Googleフォーム・スプレッドシート設定手順
└── template_deepresearch.md   # 店舗データ定期更新用プロンプトテンプレート
```

## セットアップ・運用方法

### 1. ローカルでの動作確認

`fetch` で `data/stores.json` を読み込むため、ローカルHTTPサーバー経由で `index.html` を開いてください。

```bash
# Python を使う場合
python -m http.server 8000
```

ブラウザで `http://localhost:8000` にアクセスして確認できます。

### 2. Googleフォーム・スプレッドシート連携

詳細な設定手順は [template_googleform.md](./template_googleform.md) を参照してください。  
Webサイト上の「この店の訪問記録を追加」ボタンからのみフォームを開く運用とし、質問「店舗」を **記述式（短文）** にしておくことで、新店舗追加時のフォーム編集は不要になります。

1. Googleフォームを作成し、質問「店舗」を **記述式（短文）** として作成します。
2. フォームの事前入力リンクから「店舗」質問のパラメータID（`entry.数字`）を取得します。
3. 回答先スプレッドシートを「ファイル → 共有 → ウェブに公開」から **CSV形式** で公開します。
4. `js/config.js` に以下を設定します。
   - `VISIT_LOG_CSV_URL`: 公開CSVのURL
   - `GOOGLE_FORM_URL`: GoogleフォームのURL
   - `GOOGLE_FORM_STORE_ENTRY_ID`: 事前入力リンク用の `entry.数字` パラメータ（必須）
   - `CSV_COLUMNS`: フォームの質問タイトルと一致させるカラム名マッピング

### 3. 店舗マスタの更新

`data/stores.json` の更新・新規店舗追加には [template_deepresearch.md](./template_deepresearch.md) のテンプレートを利用できます。既存の訪問ログとの紐づけを維持するため、既存店舗の `id` は変更・削除せず、閉店時は `status` を `"closed"` に更新してください。`data/stores.json` を更新するだけで、新規店舗の訪問記録リンクも自動で有効になります。
