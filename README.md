# 全国スペシャルティコーヒー巡りマップ (Coffee Map Japan)

日本全国のスペシャルティコーヒー店舗を地図と一覧で閲覧し、Googleフォーム経由で記録した個人の訪問ログを自動反映する静的Webアプリケーションです。

## 公開サイト（GitHub Pages）

- **URL**: https://tbx-ryu.github.io/coffee_map/

## 主な機能

- **インタラクティブ全国マップ（APIキー不要）**
  - デフォルトで **OpenStreetMap 標準** を表示し、右上の切替ボタンから **国土地理院 淡色地図** に変更可能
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
│   └── stores.json            # 初期データ／バックアップ用JSON（Webアプリからは直接参照しません）
├── spec.md                    # 実装仕様書
├── template_googleform.md     # 訪問記録用Googleフォーム・スプレッドシート設定手順
└── template_deepresearch.md   # Gemini店舗調査・スプレッドシート更新用プロンプトテンプレート
```

## セットアップ・運用方法

### 1. ローカルでの動作確認

ローカルHTTPサーバー経由で `index.html` を開いて確認できます（店舗マスタ・訪問ログともに `js/config.js` に設定した Googleスプレッドシートの公開CSVを直接読み込みます）。

```bash
# Python を使う場合
python -m http.server 8000
```

ブラウザで `http://localhost:8000` にアクセスして確認できます。

### 2. Googleフォーム・スプレッドシート連携

詳細な設定手順は [template_googleform.md](./template_googleform.md) を参照してください。  
訪問記録用フォームの質問「店舗」を **記述式（短文）** にしてWebサイトの事前入力リンクから開く運用にすることで、新店舗追加時のフォーム編集は不要になります。

1. 訪問記録用Googleフォームを作成し、質問「店舗」を **記述式（短文）** とします。
2. 事前入力リンクから「店舗」質問のパラメータID（`entry.数字`）を取得します。
3. 回答先スプレッドシートを「ファイル → 共有 → ウェブに公開」から **CSV形式** で公開します。
4. `js/config.js` に以下を設定します。
   - `VISIT_LOG_CSV_URL`: 訪問記録スプレッドシートの公開CSV URL
   - `GOOGLE_FORM_URL`: 訪問記録用GoogleフォームのURL
   - `GOOGLE_FORM_STORE_ENTRY_ID`: 事前入力リンク用の `entry.数字` パラメータ（必須）
   - `CSV_COLUMNS`: フォームの質問タイトルと一致させるカラム名マッピング

### 3. 店舗マスタの追加・更新（Googleスプレッドシート直結）

Webアプリは `data/stores.json` を読み込まず、`js/config.js` の `STORE_MASTER_CSV_URL` に設定された **「店舗マスタ」Googleスプレッドシートの公開CSVのみ** を直接参照します。

#### 初回セットアップ（1回のみ）
1. Googleスプレッドシートに「店舗マスタ」タブを作成し、1行目のヘッダーとして `id`, `name`, `branch`, `prefecture`, `lat`, `lng`, `address`, `access`, `hours`, `closed`, `notes`, `awards`, `features`, `tags`, `status`, `updated_at` を設定します（ヘッダーなしの場合もアプリ側で固定列順として読み込み可能です）。
2. 「ファイル → 共有 → ウェブに公開」から「店舗マスタ」タブを **CSV形式** で公開し、そのURLを `js/config.js` の `STORE_MASTER_CSV_URL` に設定します。
3. [template_deepresearch.md](./template_deepresearch.md) のプロンプト（対象スプレッドシートURLとシート名 `店舗マスタ` を記入したもの）を **Googleドキュメントとして Googleドライブ上に保存** しておきます。

#### 普段の更新フロー（Gemini Deep Research → スプレッドシート直接反映）
1. PC・スマホの Gemini アプリから Googleドライブ上のプロンプト用 Googleドキュメントを参照させ、対象エリアや追加条件（例：「九州（福岡・熊本）を中心に5〜8店舗追加して」）だけを指定して実行します。
2. Gemini が追加確認を挟まずに以下の4ステップを一気通貫で連続実行します：
   - **ステップ1（事前確認）**: 「店舗マスタ」シートを読み込み、既存店舗との重複防止と現在の最大 `id` を確認
   - **ステップ2（新規調査）**: 競技会入賞実績・国際品評会（COE / BoP）・業界内の注目度等を基準に新規店舗と座標（`lat` / `lng`）を調査
   - **ステップ3（既存最新化）**: 閉店・移転・営業時間変更等があれば既存 `id` を維持したまま更新内容を整理（閉店時は `status` を `closed`）
   - **ステップ4（表出力＆直接反映）**: Markdown表を出力し、続けて Google Sheets ツールで「店舗マスタ」シートの既存フォーマットに合わせて直接行を追加・更新
3. 公開CSVへの反映（最大5分程度）後、Webアプリが自動で最新データを読み込んでマップ・一覧に表示します。既存の訪問ログとの紐づけを維持するため、既存店舗の `id` は変更・削除しないでください。
