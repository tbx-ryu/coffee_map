# 全国スペシャルティコーヒー巡りマップ 実装仕様書

## 1. プロジェクト概要
日本全国のスペシャルティコーヒー店舗を地図と一覧で閲覧し、Googleフォーム経由で記録した個人の訪問ログを自動反映する静的Webアプリケーション。GitHub Pagesでのホスティングを前提とする。

## 2. 技術スタック・制約
- **構成**: ビルド不要の静的サイト（HTML5 / CSS3 / Vanilla JavaScript ES6+）
- **地図ライブラリ**: Leaflet.js（CDN読み込み）。店舗数が全国規模に増えた際も視認性を保つため、必要に応じて Leaflet.markercluster の導入も可。
- **地図タイル（APIキー不要）**:
  - デフォルト: 国土地理院 淡色地図 (`https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png`)
  - 切替オプション: OpenStreetMap 標準 (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`)
- **CSVパーサー**: PapaParse（CDN読み込み、Googleスプレッドシートの公開CSV解析用）
- **レスポンシブ対応**: PC（左サイドバー＋右地図）およびスマートフォン（地図メイン＋ボトムシート／ドロワー切替）の両方に対応すること。

## 3. ディレクトリ構成
/
├── index.html          # メインHTML
├── css/
│   └── style.css       # スタイルシート
├── js/
│   ├── config.js       # 外部URL設定（スプレッドシートCSV URL、GoogleフォームURL）
│   └── app.js          # 地図描画・データ結合・UI制御ロジック
└── data/
    └── stores.json     # 店舗マスタデータ（Deep Researchで定期更新）

## 4. データスキーマ

### 4-1. `data/stores.json`
47都道府県すべての店舗を格納可能なスキーマとする。`prefecture` は必ず公式の都道府県名（`"北海道"`, `"東京都"`, `"神奈川県"`, `"京都府"`, `"大阪府"` 等）で統一する。

```json
{
  "last_updated": "2026-12-05",
  "stores": [
    {
      "id": 1,
      "name": "KOFFEE MAMEYA -Kakeru-",
      "branch": "清澄白河",
      "prefecture": "東京都",
      "lat": 35.6795,
      "lng": 139.8058,
      "address": "東京都江東区平野2-16-14",
      "access": "清澄白河駅 徒歩10〜12分",
      "hours": "11:00〜18:00 / 19:00",
      "closed": "要予約ページ確認",
      "notes": "完全予約制・24h前以降キャンセル料8,500円",
      "awards": "JSC 2026優勝(清水), JBrC 2026準優勝(望月), JCIGSC 2025・2026連覇(図師)",
      "features": "抽出法別＆料理・カクテルコース(8,500〜12,000円)",
      "tags": ["要予約", "浅煎り", "コース体験"],
      "status": "active"
    }
  ]
}