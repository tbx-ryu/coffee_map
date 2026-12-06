/**
 * 全国スペシャルティコーヒー巡りマップ — 店舗マスタ自動集約 GAS
 *
 * 【仕組み】
 * 1. Geminiアプリの「スプレッドシートにエクスポート」で新規作成されたスプレッドシートを
 *    Googleドライブ上の指定フォルダ（例: coffee_map_inbox）に入れます。
 * 2. このスクリプトを時間主導トリガー（5〜15分おき）で自動実行すると、
 *    新規スプレッドシートの店舗行を「店舗マスタ」シートへ自動マージし、
 *    取り込み済みの元ファイルをゴミ箱へ移動します。
 * 3. 「店舗マスタ」シートを「ファイル → 共有 → ウェブに公開（CSV）」にして、
 *    そのURLを Webアプリの js/config.js（STORE_MASTER_CSV_URL）に設定します。
 */

const CONFIG = {
  // 集約先のシート名（このスクリプトを紐づけたスプレッドシート内のタブ名）
  MASTER_SHEET_NAME: '店舗マスタ',

  // 取り込み待ちスプレッドシートを入れるGoogleドライブのフォルダID
  // フォルダを開いたときのURL `https://drive.google.com/drive/folders/【ここ】` を貼り付けてください
  INBOX_FOLDER_ID: '1U4OJAHTnYtJFQSnh915WXwfHh6_1Zbp7',

  // 処理完了後に元ファイルをゴミ箱へ移動するか（安全のため完全削除ではなくゴミ箱移動）
  TRASH_PROCESSED_FILES: true,

  // 初期データ（18店舗）取り込み用の GitHub Pages URL
  GITHUB_STORES_JSON_URL: 'https://tbx-ryu.github.io/coffee_map/data/stores.json'
};

// 店舗マスタの標準列定義（順番固定）
const MASTER_HEADERS = [
  'id',
  'name',
  'branch',
  'prefecture',
  'lat',
  'lng',
  'address',
  'access',
  'hours',
  'closed',
  'notes',
  'awards',
  'features',
  'tags',
  'status',
  'updated_at'
];

// 日本語ヘッダー等で出力された場合の自動エイリアス対応
const HEADER_ALIASES = {
  id: ['id', 'ID', '店舗id', '店舗ID'],
  name: ['name', '店名', '店舗名', 'ブランド名'],
  branch: ['branch', '対象店舗', '支店', 'エリア', '店舗・エリア'],
  prefecture: ['prefecture', '都道府県', '都県'],
  lat: ['lat', '緯度', '緯度 (lat)'],
  lng: ['lng', '経度', '経度 (lng)'],
  address: ['address', '住所'],
  access: ['access', 'アクセス', '最寄駅・アクセス', '最寄駅'],
  hours: ['hours', '営業時間'],
  closed: ['closed', '定休日'],
  notes: ['notes', '注意点', '予約・注意点', '備考', 'メモ'],
  awards: ['awards', '受賞歴', '競技会実績・品評会背景', '実績'],
  features: ['features', '特徴', '焙煎機・抽出・特徴'],
  tags: ['tags', 'タグ'],
  status: ['status', 'ステータス', '営業状況'],
  updated_at: ['updated_at', '更新日', '最終更新日']
};

/**
 * 今日の日付を YYYY-MM-DD 形式で返す
 */
function formatToday_() {
  return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
}

/**
 * 「店舗マスタ」シートを取得（なければ作成・ヘッダー行がなければ1行目に補完）
 */
function ensureMasterSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.MASTER_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.MASTER_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(MASTER_HEADERS);
    sheet.setFrozenRows(1);
    return sheet;
  }

  const firstCell = String(sheet.getRange(1, 1).getValue() || '').trim().toLowerCase();
  const idAliases = (HEADER_ALIASES.id || ['id']).map((a) => a.toLowerCase());
  if (!idAliases.includes(firstCell)) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, MASTER_HEADERS.length).setValues([MASTER_HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * 既存マスタの id -> 行番号(1始まり) マップと最大IDを取得
 */
function buildMasterIndex_(masterSheet) {
  const values = masterSheet.getDataRange().getValues();
  const idToRowIndex = new Map();
  let maxId = 0;

  for (let r = 1; r < values.length; r++) {
    const idNum = Number(values[r][0]);
    if (Number.isFinite(idNum) && idNum > 0) {
      idToRowIndex.set(idNum, r + 1);
      if (idNum > maxId) maxId = idNum;
    }
  }
  return { idToRowIndex, maxId };
}

/**
 * 1店舗分のレコードを店舗マスタへ Upsert（既存IDは非空項目のみ上書き・新規は追記）
 */
function upsertStoreRecord_(masterSheet, indexState, record, todayStr) {
  let targetId = Number(record.id);
  if (!Number.isFinite(targetId) || targetId <= 0) {
    indexState.maxId += 1;
    targetId = indexState.maxId;
  } else if (targetId > indexState.maxId) {
    indexState.maxId = targetId;
  }
  record.id = targetId;

  if (Array.isArray(record.tags)) {
    record.tags = record.tags.join(', ');
  }
  if (!record.updated_at) {
    record.updated_at = todayStr;
  }

  if (indexState.idToRowIndex.has(targetId)) {
    const rowIndex = indexState.idToRowIndex.get(targetId);
    const existingRow = masterSheet.getRange(rowIndex, 1, 1, MASTER_HEADERS.length).getValues()[0];
    const mergedRow = MASTER_HEADERS.map((key, idx) => {
      if (key === 'updated_at') {
        return record.updated_at || todayStr;
      }
      const incoming = record[key];
      if (incoming !== '' && incoming !== null && incoming !== undefined) {
        return incoming;
      }
      return existingRow[idx];
    });
    masterSheet.getRange(rowIndex, 1, 1, MASTER_HEADERS.length).setValues([mergedRow]);
    return 'updated';
  }

  if (!record.status) {
    record.status = 'active';
  }
  const newRow = MASTER_HEADERS.map((key) => (record[key] !== undefined ? record[key] : ''));
  masterSheet.appendRow(newRow);
  indexState.idToRowIndex.set(targetId, masterSheet.getLastRow());
  return 'added';
}

/**
 * 初回セットアップ用：
 * 「店舗マスタ」シートを作成し、ヘッダー行を整えます。
 * 最初に1回だけ手動実行してください。
 */
function setupMasterSheet() {
  ensureMasterSheet_();
  Logger.log('セットアップ完了: ' + CONFIG.MASTER_SHEET_NAME);
}

/**
 * 初回データ投入用（任意・1回のみ）：
 * GitHub Pages 上の data/stores.json を取得し、全18店舗を「店舗マスタ」へ投入します。
 */
function seedFromGitHubStoresJson() {
  const masterSheet = ensureMasterSheet_();
  const res = UrlFetchApp.fetch(CONFIG.GITHUB_STORES_JSON_URL, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    throw new Error(`stores.json の取得に失敗しました (HTTP ${res.getResponseCode()})`);
  }

  const data = JSON.parse(res.getContentText('UTF-8'));
  const stores = Array.isArray(data.stores) ? data.stores : [];
  const defaultDate = data.last_updated || formatToday_();
  const indexState = buildMasterIndex_(masterSheet);

  let added = 0;
  let updated = 0;
  stores.forEach((store) => {
    const copy = Object.assign({}, store);
    if (!copy.updated_at) copy.updated_at = defaultDate;
    const action = upsertStoreRecord_(masterSheet, indexState, copy, defaultDate);
    if (action === 'added') added++;
    else updated++;
  });

  Logger.log(`初期データ投入完了: 新規 ${added}店 / 更新 ${updated}店`);
}

/**
 * メイン処理（時間主導トリガーまたは Webアプリ doGet() から実行）
 * 指定フォルダ内のスプレッドシートをすべて集約し、元ファイルをゴミ箱へ移動します。
 * @return {{processedFiles: number, addedCount: number, updatedCount: number, skippedFiles: string[], errors: string[]}}
 */
function mergeInboxSpreadsheets() {
  if (!CONFIG.INBOX_FOLDER_ID || CONFIG.INBOX_FOLDER_ID === 'ここにフォルダIDを貼り付け') {
    throw new Error('CONFIG.INBOX_FOLDER_ID にGoogleドライブのフォルダIDを設定してください。');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ensureMasterSheet_();

  const folder = DriveApp.getFolderById(CONFIG.INBOX_FOLDER_ID);
  const files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  const indexState = buildMasterIndex_(masterSheet);
  const todayStr = formatToday_();

  let processedFiles = 0;
  let addedCount = 0;
  let updatedCount = 0;
  const skippedFiles = [];
  const errors = [];

  while (files.hasNext()) {
    const file = files.next();

    // 万が一マスタ自身が同じフォルダに入っていても絶対に削除しない
    if (file.getId() === ss.getId()) {
      continue;
    }

    try {
      const importSs = SpreadsheetApp.openById(file.getId());
      const importSheet = importSs.getSheets()[0];
      const rows = importSheet.getDataRange().getValues();

      if (rows.length < 2) {
        Logger.log(`スキップ（データ行なし）: ${file.getName()}`);
        skippedFiles.push(`${file.getName()}（データ行なし）`);
        continue;
      }

      const colMap = buildColumnMap_(rows[0]);
      if (colMap.name === -1 && colMap.id === -1) {
        Logger.log(`スキップ（ヘッダー不一致）: ${file.getName()}`);
        skippedFiles.push(`${file.getName()}（ヘッダー不一致）`);
        continue;
      }

      let fileHadRecords = false;
      for (let i = 1; i < rows.length; i++) {
        const record = extractRecord_(rows[i], colMap);
        // 完全に空の行はスキップ
        if (!record.id && !record.name) continue;

        const action = upsertStoreRecord_(masterSheet, indexState, record, todayStr);
        if (action === 'added') addedCount++;
        else updatedCount++;
        fileHadRecords = true;
      }

      if (fileHadRecords && CONFIG.TRASH_PROCESSED_FILES) {
        file.setTrashed(true);
      }
      processedFiles++;
      Logger.log(`取り込み完了: ${file.getName()}`);
    } catch (err) {
      Logger.log(`エラー (${file.getName()}): ${err.message}`);
      errors.push(`${file.getName()}: ${err.message}`);
    }
  }

  Logger.log(`完了: ファイル ${processedFiles}件 / 新規 ${addedCount}店 / 更新 ${updatedCount}店`);
  return { processedFiles, addedCount, updatedCount, skippedFiles, errors };
}

/**
 * Webアプリ用エンドポイント（スマホ等からURLを1タップして即時実行）
 *
 * 【デプロイ手順】
 * Apps Script エディタ右上の「デプロイ → 新しいデプロイ → ウェブアプリ」から
 * - 次のユーザーとして実行: 自分
 * - アクセスできるユーザー: 自分のみ
 * を選んでデプロイし、発行されたURLをスマホのブックマーク等へ保存してください。
 */
function doGet() {
  let title = '店舗マスタ集約完了';
  let statusClass = 'ok';
  let summaryHtml = '';

  try {
    const result = mergeInboxSpreadsheets();
    const skippedHtml = result.skippedFiles.length
      ? `<p class="warn">スキップ: ${escapeHtml_(result.skippedFiles.join(', '))}</p>`
      : '';
    const errorsHtml = result.errors.length
      ? `<p class="err">エラー: ${escapeHtml_(result.errors.join(', '))}</p>`
      : '';

    summaryHtml = `
      <div class="metrics">
        <div><span>処理ファイル</span><strong>${result.processedFiles}件</strong></div>
        <div><span>新規追加</span><strong>${result.addedCount}店</strong></div>
        <div><span>上書き更新</span><strong>${result.updatedCount}店</strong></div>
      </div>
      ${skippedHtml}
      ${errorsHtml}
      <p class="note">※公開CSVへの反映には数分かかる場合があります。</p>
    `;
  } catch (err) {
    title = '集約エラー';
    statusClass = 'err-box';
    summaryHtml = `<p class="err">${escapeHtml_(err.message)}</p>`;
  }

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml_(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif; background: #faf8f5; color: #231b17; margin: 0; padding: 24px 16px; }
    .card { max-width: 440px; margin: 0 auto; background: #fff; border: 1px solid #e7dfd6; border-radius: 14px; padding: 22px 20px; box-shadow: 0 6px 20px rgba(35,27,23,0.08); }
    h1 { margin: 0 0 14px; font-size: 18px; }
    .ok h1 { color: #2e6f52; }
    .err-box h1 { color: #b83b3b; }
    .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
    .metrics div { background: #faf8f5; border: 1px solid #e7dfd6; border-radius: 8px; padding: 10px 8px; text-align: center; }
    .metrics span { display: block; font-size: 11px; color: #8a7e75; }
    .metrics strong { font-size: 18px; color: #231b17; }
    .warn { font-size: 12.5px; color: #7c5621; background: #fbf5ea; padding: 8px 10px; border-radius: 6px; }
    .err { font-size: 12.5px; color: #9c2b2b; background: #fdecec; padding: 8px 10px; border-radius: 6px; }
    .note { font-size: 12px; color: #8a7e75; margin: 12px 0 18px; }
    .btn { display: block; text-align: center; background: #b85d3b; color: #fff; text-decoration: none; font-weight: 600; padding: 12px 16px; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="card ${statusClass}">
    <h1>${escapeHtml_(title)}</h1>
    ${summaryHtml}
    <a class="btn" href="https://tbx-ryu.github.io/coffee_map/" target="_top">Coffee Map を開く</a>
  </div>
</body>
</html>`;

  return HtmlService.createHtmlOutput(html)
    .setTitle(title)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * ヘッダー行から各標準キーの列インデックスを特定する
 */
function buildColumnMap_(headerRow) {
  const normalizedHeaders = headerRow.map((h) => String(h || '').trim().toLowerCase());
  const colMap = {};

  MASTER_HEADERS.forEach((key) => {
    const aliases = (HEADER_ALIASES[key] || [key]).map((a) => a.toLowerCase());
    let foundIdx = -1;
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (aliases.includes(normalizedHeaders[i])) {
        foundIdx = i;
        break;
      }
    }
    colMap[key] = foundIdx;
  });

  return colMap;
}

/**
 * 1行分のデータを標準レコードオブジェクトへ変換
 */
function extractRecord_(row, colMap) {
  const record = {};
  MASTER_HEADERS.forEach((key) => {
    const idx = colMap[key];
    if (idx === -1 || idx >= row.length) {
      record[key] = '';
      return;
    }
    const val = row[idx];
    if (val === null || val === undefined) {
      record[key] = '';
    } else if (typeof val === 'string') {
      record[key] = val.trim();
    } else {
      record[key] = val;
    }
  });
  return record;
}
