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
│   └── stores.json            # 初期データ投入（GAS seedFromGitHubStoresJson）およびバックアップ用JSON（Webアプリからは直接参照しません）
├── gas/
│   └── merge_stores.gs        # Googleスプレッドシート自動集約＆元ファイル削除用GAS
├── spec.md                    # 実装仕様書
├── template_googleform.md     # 訪問記録用Googleフォーム・スプレッドシート設定手順
└── template_deepresearch.md   # Geminiスプレッドシート出力用プロンプトテンプレート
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

### 3. 店舗マスタの追加・更新（Gemini エクスポート ＋ GAS自動集約）

店舗マスタは、**Geminiの「スプレッドシートにエクスポート」→ GASによる自動集約＆元ファイル削除 → 公開CSV読み込み** のみで管理します（Webアプリは `data/stores.json` を読み込まず、集約済み「店舗マスタ」シートの公開CSV `STORE_MASTER_CSV_URL` を直接参照します）。

#### 初回セットアップ（1回のみ）
1. 集約先となるGoogleスプレッドシート（訪問ログと同じスプレッドシートの別タブでも可）を開き、**「拡張機能 → Apps Script」** に [gas/merge_stores.gs](./gas/merge_stores.gs) の内容を貼り付けます。
2. Googleドライブ上に取り込み待ちファイル用のフォルダ（例：`coffee_map_inbox`）を作成し、フォルダIDをスクリプト内の `CONFIG.INBOX_FOLDER_ID` に設定します。
3. Apps Script エディタ上で `setupMasterSheet` →（初期18店舗を取り込む場合は）`seedFromGitHubStoresJson` を1回実行します。
4. 実行トリガーを設定します（併用がおすすめです）：
   - **即時反映用（Webアプリ）**: 右上の **「デプロイ → 新しいデプロイ → ウェブアプリ」**（実行するユーザー：`自分`／アクセスできるユーザー：`自分のみ`）で公開し、発行されたURLをスマホのブックマーク等に保存します（`doGet()` が動作します）。
   - **自動回収用（保険）**: トリガー（時計アイコン）から `mergeInboxSpreadsheets` を時間主導型（1日1回など）で登録します。
5. 「店舗マスタ」タブを「ファイル → 共有 → ウェブに公開」から **CSV形式** で公開し、そのURLを `js/config.js` の `STORE_MASTER_CSV_URL` に設定します。

#### スマホでの普段の更新フロー
1. スマホのGeminiで [template_deepresearch.md](./template_deepresearch.md) のプロンプトを使って調査を実行し、出力された表を **「スプレッドシートにエクスポート」** します。
2. 作成された新規スプレッドシートを Googleドライブの取込用フォルダへ移動します。
3. 保存しておいた **GAS WebアプリのURLを1タップ** すると即座に「店舗マスタ」へ統合（既存 `id` は上書き・新規は追記・`id` 空欄は自動採番）＆元ファイルがゴミ箱へ移動します（タップし忘れても定期トリガーで自動回収されます）。その後、公開CSV経由でWebマップへ反映されます。
