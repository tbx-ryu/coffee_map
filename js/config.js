/**
 * 全国スペシャルティコーヒー巡りマップ 外部設定ファイル
 *
 * Googleフォーム・スプレッドシートとの連携手順は template_googleform.md を参照してください。
 */
window.COFFEE_MAP_CONFIG = {
  /**
   * GASで集約された「店舗マスタ」Googleスプレッドシートの「ウェブに公開」CSV URL（必須）
   * このCSVがWebアプリの唯一の店舗マスタデータソースとして読み込まれます。
   * （「店舗マスタ」タブの公開CSV URLに gid=... を合わせて設定してください）
   */
  STORE_MASTER_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vT19McKNXpU1cPYMxbkZU7M8boJSH5wVS7-VVWtonKEazTH_TD2Vgt1Wa2cBXvZfEXBD5Ce0F2PiZ5G/pub?gid=522718943&single=true&output=csv',

  /**
   * 店舗マスタ即時集約用の GAS WebアプリURL（任意・ガイドモーダル内に表示）
   * ※デプロイ設定「アクセスできるユーザー: 自分のみ」の場合、作者アカウントでのみ実行可能です。
   */
  STORE_MERGE_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbygyCfhURUrflSdBW5t30rPgyxWzoVg45jJJQJcHhgkQjwAFWa1ulLrzbNYVdKuF6-M/exec',

  /**
   * 「店舗マスタ」CSVのカラム名マッピング
   */
  STORE_MASTER_CSV_COLUMNS: {
    id: 'id',
    name: 'name',
    branch: 'branch',
    prefecture: 'prefecture',
    lat: 'lat',
    lng: 'lng',
    address: 'address',
    access: 'access',
    hours: 'hours',
    closed: 'closed',
    notes: 'notes',
    awards: 'awards',
    features: 'features',
    tags: 'tags',
    status: 'status',
    updatedAt: 'updated_at'
  },

  /**
   * Googleスプレッドシートの「ウェブに公開」CSV URL
   * 例: 'https://docs.google.com/spreadsheets/d/e/2PACX-xxxx/pub?gid=0&single=true&output=csv'
   * 未設定（空文字）の場合、訪問ログなしで店舗マップとして動作します。
   */
  VISIT_LOG_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vT19McKNXpU1cPYMxbkZU7M8boJSH5wVS7-VVWtonKEazTH_TD2Vgt1Wa2cBXvZfEXBD5Ce0F2PiZ5G/pub?gid=1286636072&single=true&output=csv',

  /**
   * 訪問記録追加用のGoogleフォームURL
   * 例: 'https://docs.google.com/forms/d/e/1FAIpQLSeXXXX/viewform'
   */
  GOOGLE_FORM_URL: 'https://docs.google.com/forms/d/e/1FAIpQLScHWwLFN3jBC5uUUNtUlx5UaAgWJTXkd-rsUhnhzkgOE_GaoQ/viewform?usp=publish-editor',

  /**
   * Googleフォーム事前入力リンク用の「店舗」質問のパラメータID
   * 例: 'entry.123456789'
   * 未設定の場合は店舗の自動選択なしでフォームを開きます。
   */
  GOOGLE_FORM_STORE_ENTRY_ID: 'entry.1864969622',

  /**
   * 地図の初期表示設定（日本全国が収まる中心座標とズームレベル）
   */
  MAP_DEFAULT_CENTER: [36.2048, 138.2529],
  MAP_DEFAULT_ZOOM: 5,

  /**
   * 店舗選択時のズームレベル
   */
  MAP_FOCUS_ZOOM: 15,

  /**
   * CSVカラム名のマッピング（Googleフォームの質問タイトルと一致させてください）
   */
  CSV_COLUMNS: {
    timestamp: 'タイムスタンプ',
    store: '店舗',
    visitDate: '訪問日',
    rating: '評価',
    beans: '注文した豆',
    brewMethod: '抽出方法',
    memo: '感想'
  }
};
