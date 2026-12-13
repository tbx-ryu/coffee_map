(() => {
  'use strict';

  const CONFIG = window.COFFEE_MAP_CONFIG || {};

  /** 47都道府県（地方グループ付き・公式名称） */
  const REGIONS = [
    { name: '北海道', prefectures: ['北海道'] },
    { name: '東北', prefectures: ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'] },
    { name: '関東', prefectures: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'] },
    { name: '中部', prefectures: ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'] },
    { name: '近畿', prefectures: ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'] },
    { name: '中国', prefectures: ['鳥取県', '島根県', '岡山県', '広島県', '山口県'] },
    { name: '四国', prefectures: ['徳島県', '香川県', '愛媛県', '高知県'] },
    { name: '九州・沖縄', prefectures: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'] }
  ];

  const PREFECTURE_ORDER = new Map();
  let orderIdx = 0;
  REGIONS.forEach((region) => {
    region.prefectures.forEach((pref) => {
      PREFECTURE_ORDER.set(pref, orderIdx++);
    });
  });

  /** 動作プレビュー用のサンプル訪問ログ */
  const DEMO_VISITS = [
    {
      storeId: 1,
      visitDate: '2026-11-20',
      rating: 5,
      beans: 'パナマ ゲイシャ ウォッシュド / コース',
      brewMethod: 'コース',
      memo: '抽出法の違いによる香りの広がりが圧巻。冷めてからの甘みの余韻も素晴らしかった。'
    },
    {
      storeId: 1,
      visitDate: '2026-08-14',
      rating: 5,
      beans: 'コロンビア シドラ ナチュラル',
      brewMethod: 'コース',
      memo: '夏限定のコーヒーカクテルペアリングを体験。温度帯ごとの設計が丁寧。'
    },
    {
      storeId: 8,
      visitDate: '2026-10-03',
      rating: 5,
      beans: 'ホンジュラス COE入賞ロット ウォッシュド',
      brewMethod: 'ドリップ',
      memo: 'クリーンで透明感のある酸と蜂蜜のような甘み。隣接のCORNER 27でゆっくり味わえた。'
    },
    {
      storeId: 13,
      visitDate: '2026-09-12',
      rating: 4,
      beans: 'エチオピア ゲイシャ ナチュラル',
      brewMethod: 'ドリップ',
      memo: '旧焙煎所カフェの落ち着いた空間で希少ロットを体験。グルテンフリーの焼き菓子とも好相性。'
    }
  ];

  /** アプリケーション状態 */
  const state = {
    lastUpdated: '',
    stores: [],
    visitsByStoreId: new Map(), // Map<number, Array<VisitLog>>
    usingDemoLogs: false,
    filters: {
      query: '',
      visitStatus: 'all', // 'all' | 'visited' | 'unvisited'
      prefecture: '',
      tags: new Set(),
      showClosed: false,
      sort: 'id' // 'id' | 'prefecture' | 'rating' | 'visits'
    },
    selectedStoreId: null,
    activeTile: 'osm',
    sheetExpanded: false
  };

  /** Leaflet インスタンス */
  let map = null;
  let tileLayers = {};
  let markerClusterGroup = null;
  let markersByStoreId = new Map();
  let userLocationMarker = null;

  /** DOM 要素参照 */
  const dom = {};

  function cacheDom() {
    dom.appShell = document.getElementById('app-shell');
    dom.sidebar = document.getElementById('sidebar');
    dom.sheetHandleBtn = document.getElementById('sheet-handle-btn');
    dom.mobileSheetSummary = document.getElementById('mobile-sheet-summary');
    dom.listView = document.getElementById('sidebar-list-view');
    dom.detailView = document.getElementById('sidebar-detail-view');
    dom.detailContent = document.getElementById('detail-content');
    dom.detailBackBtn = document.getElementById('detail-back-btn');
    dom.detailFocusMapBtn = document.getElementById('detail-focus-map-btn');

    dom.lastUpdatedBadge = document.getElementById('last-updated-badge');
    dom.syncStatusText = document.getElementById('sync-status-text');
    dom.refreshLogsBtn = document.getElementById('refresh-logs-btn');
    dom.openGuideBtn = document.getElementById('open-guide-btn');

    dom.statVisited = document.getElementById('stat-visited');
    dom.statTotal = document.getElementById('stat-total');
    dom.statPrefectures = document.getElementById('stat-prefectures');
    dom.statVisits = document.getElementById('stat-visits');
    dom.statProgressFill = document.getElementById('stat-progress-fill');

    dom.searchInput = document.getElementById('search-input');
    dom.searchClearBtn = document.getElementById('search-clear-btn');
    dom.visitTabs = Array.from(document.querySelectorAll('.seg-tab'));
    dom.prefectureSelect = document.getElementById('prefecture-select');
    dom.sortSelect = document.getElementById('sort-select');
    dom.tagChips = document.getElementById('tag-chips');
    dom.resultsCount = document.getElementById('results-count');
    dom.showClosedToggle = document.getElementById('show-closed-toggle');
    dom.resetFiltersBtn = document.getElementById('reset-filters-btn');
    dom.storeList = document.getElementById('store-list');

    dom.tileBtns = Array.from(document.querySelectorAll('.tile-btn'));
    dom.fitBoundsBtn = document.getElementById('fit-bounds-btn');
    dom.locateMeBtn = document.getElementById('locate-me-btn');
    dom.sidebarCollapseBtn = document.getElementById('sidebar-collapse-btn');

    dom.guideModal = document.getElementById('guide-modal');
    dom.closeGuideBtn = document.getElementById('close-guide-btn');
    dom.loadDemoLogsBtn = document.getElementById('load-demo-logs-btn');
    dom.clearDemoLogsBtn = document.getElementById('clear-demo-logs-btn');
    dom.toastContainer = document.getElementById('toast-container');
  }

  /* ========================================================================
     Utilities
     ======================================================================== */

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, duration = 3000) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    dom.toastContainer.appendChild(el);
    requestAnimationFrame(() => el.classList.add('visible'));
    setTimeout(() => {
      el.classList.remove('visible');
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  function isMobileViewport() {
    return window.matchMedia('(max-width: 820px)').matches;
  }

  function updateMobileSheetSummary(count) {
    if (!dom.mobileSheetSummary) return;
    const total = typeof count === 'number' ? count : getFilteredStores().length;
    dom.mobileSheetSummary.textContent = state.sheetExpanded
      ? `地図に戻る（${total}件）`
      : `${total}件の店舗を表示中 · 一覧を見る`;
  }

  function setSheetExpanded(expanded) {
    state.sheetExpanded = expanded;
    dom.sidebar.classList.toggle('sheet-expanded', expanded);
    updateMobileSheetSummary();
  }

  function getStoreVisits(storeId) {
    return state.visitsByStoreId.get(storeId) || [];
  }

  function getStoreStats(storeId) {
    const visits = getStoreVisits(storeId);
    const count = visits.length;
    if (count === 0) {
      return { visited: false, count: 0, avgRating: 0, latestDate: '' };
    }
    const rated = visits.filter((v) => v.rating > 0);
    const avgRating = rated.length
      ? rated.reduce((sum, v) => sum + v.rating, 0) / rated.length
      : 0;
    return {
      visited: true,
      count,
      avgRating,
      latestDate: visits[0].visitDate || ''
    };
  }

  function renderStars(rating) {
    const rounded = Math.round(rating);
    const full = Math.max(0, Math.min(5, rounded));
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  }

  function getStatusLabel(status) {
    if (status === 'closed') return '閉店';
    if (status === 'temporary_closed') return '一時休業';
    return '営業中';
  }

  function buildPrefillFormUrl(store) {
    const baseUrl = (CONFIG.GOOGLE_FORM_URL || '').trim();
    if (!baseUrl) return null;
    const entryId = (CONFIG.GOOGLE_FORM_STORE_ENTRY_ID || '').trim();
    if (!entryId) return baseUrl;
    const storeOptionValue = `${store.id}: ${store.name}`;
    try {
      const url = new URL(baseUrl);
      url.searchParams.set('usp', 'pp_url');
      url.searchParams.set(entryId, storeOptionValue);
      return url.toString();
    } catch {
      const separator = baseUrl.includes('?') ? '&' : '?';
      return `${baseUrl}${separator}usp=pp_url&${encodeURIComponent(entryId)}=${encodeURIComponent(storeOptionValue)}`;
    }
  }

  function buildGoogleMapsUrl(store) {
    const query = store.address
      ? `${store.name} ${store.address}`
      : `${store.lat},${store.lng}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  /* ========================================================================
     Map Initialization & Markers
     ======================================================================== */

  function initMap() {
    const center = CONFIG.MAP_DEFAULT_CENTER || [36.2048, 138.2529];
    const zoom = CONFIG.MAP_DEFAULT_ZOOM || 5;

    map = L.map('map', {
      center,
      zoom,
      zoomControl: false,
      preferCanvas: false
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    tileLayers.gsi = L.tileLayer(
      'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
      {
        attribution:
          '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院（淡色地図）</a>',
        maxZoom: 18
      }
    );

    tileLayers.osm = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
        maxZoom: 19
      }
    );

    tileLayers.osm.addTo(map);

    markerClusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 46,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (cluster) => {
        const childMarkers = cluster.getAllChildMarkers();
        const hasVisited = childMarkers.some((m) => m.options.isVisited);
        const count = cluster.getChildCount();
        return L.divIcon({
          html: `<div class="coffee-cluster ${hasVisited ? 'has-visited' : ''}">${count}</div>`,
          className: 'coffee-cluster-icon',
          iconSize: [38, 38],
          iconAnchor: [19, 19]
        });
      }
    });

    map.addLayer(markerClusterGroup);
  }

  function switchTileLayer(tileKey) {
    if (!tileLayers[tileKey] || state.activeTile === tileKey) return;
    map.removeLayer(tileLayers[state.activeTile]);
    tileLayers[tileKey].addTo(map);
    state.activeTile = tileKey;

    dom.tileBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tile === tileKey);
    });
  }

  function createPinIcon(store, visited, selected) {
    const isClosed = store.status && store.status !== 'active';
    let fill = '#a84928';
    if (isClosed) {
      fill = '#857e76';
    } else if (visited) {
      fill = '#215740';
    }

    const innerIcon = visited
      ? '<path d="M11.5 14.5l2.5 2.5 5-5.5" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<circle cx="15" cy="14" r="3.6" fill="#ffffff"/>';

    const svg = `
      <div class="coffee-pin ${selected ? 'is-selected' : ''}">
        <svg width="30" height="38" viewBox="0 0 30 38" xmlns="http://www.w3.org/2000/svg">
          <path d="M15 1C7.82 1 2 6.82 2 14c0 9.4 11.4 21.8 12.2 22.6a1.1 1.1 0 0 0 1.6 0C16.6 35.8 28 23.4 28 14 28 6.82 22.18 1 15 1z" fill="${fill}" stroke="#ffffff" stroke-width="2"/>
          ${innerIcon}
        </svg>
      </div>
    `;

    return L.divIcon({
      html: svg,
      className: 'coffee-marker-icon',
      iconSize: [30, 38],
      iconAnchor: [15, 37],
      popupAnchor: [0, -34]
    });
  }

  function createPopupHtml(store) {
    const stats = getStoreStats(store.id);
    const isClosed = store.status && store.status !== 'active';
    const indexLabel = `NO.${String(store.id).padStart(2, '0')}`;

    let badgeHtml = '';
    if (isClosed) {
      badgeHtml = `<span class="visit-badge closed-status">${escapeHtml(getStatusLabel(store.status))}</span>`;
    } else if (stats.visited) {
      badgeHtml = `<span class="visit-badge visited">✓ ${stats.count}回訪問${stats.avgRating ? ` · ★${stats.avgRating.toFixed(1)}` : ''}</span>`;
    }

    return `
      <div class="map-popup">
        <div class="map-popup-pref">${indexLabel} · ${escapeHtml(store.prefecture)}</div>
        <h3 class="map-popup-title">${escapeHtml(store.name)}</h3>
        ${store.branch ? `<div class="map-popup-branch">${escapeHtml(store.branch)}</div>` : ''}
        ${badgeHtml ? `<div class="map-popup-status">${badgeHtml}</div>` : ''}
        <div class="map-popup-actions">
          <button type="button" class="popup-btn" data-popup-action="detail" data-store-id="${store.id}">詳細を見る</button>
          <button type="button" class="popup-btn primary" data-popup-action="log" data-store-id="${store.id}">訪問を記録</button>
        </div>
      </div>
    `;
  }

  function renderMapMarkers(filteredStores) {
    markerClusterGroup.clearLayers();
    markersByStoreId.clear();

    filteredStores.forEach((store) => {
      if (typeof store.lat !== 'number' || typeof store.lng !== 'number') return;
      const stats = getStoreStats(store.id);
      const isSelected = state.selectedStoreId === store.id;

      const marker = L.marker([store.lat, store.lng], {
        icon: createPinIcon(store, stats.visited, isSelected),
        isVisited: stats.visited,
        storeId: store.id
      });

      marker.bindPopup(() => createPopupHtml(store), {
        maxWidth: 280,
        closeButton: true
      });

      marker.on('click', () => {
        state.selectedStoreId = store.id;
        highlightSelectedCard(store.id);
      });

      marker.on('popupopen', (e) => {
        const popupEl = e.popup.getElement();
        if (!popupEl) return;
        const detailBtn = popupEl.querySelector('[data-popup-action="detail"]');
        const logBtn = popupEl.querySelector('[data-popup-action="log"]');
        if (detailBtn) {
          detailBtn.addEventListener('click', () => openStoreDetail(store.id, false));
        }
        if (logBtn) {
          logBtn.addEventListener('click', () => handleOpenVisitForm(store));
        }
      });

      markerClusterGroup.addLayer(marker);
      markersByStoreId.set(store.id, marker);
    });
  }

  function fitMapToFilteredStores() {
    const bounds = markerClusterGroup.getBounds();
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
    } else {
      map.setView(
        CONFIG.MAP_DEFAULT_CENTER || [36.2048, 138.2529],
        CONFIG.MAP_DEFAULT_ZOOM || 5
      );
    }
  }

  /* ========================================================================
     Data Loading (stores.json & Google Sheets CSV)
     ======================================================================== */

  function parseStoreTags(rawTags, existingTags) {
    if (Array.isArray(rawTags)) {
      return rawTags.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean);
    }
    if (typeof rawTags === 'string') {
      const trimmed = rawTags.trim();
      if (!trimmed) {
        return Array.isArray(existingTags) ? existingTags : [];
      }
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean);
          }
        } catch {
          // Fall back to delimiter split
        }
      }
      return trimmed
        .split(/[,、\s]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
    }
    return Array.isArray(existingTags) ? existingTags : [];
  }

  function normalizeIncomingStore(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const id = Number(raw.id);
    if (!Number.isFinite(id) || id <= 0) return null;

    const merged = existing ? { ...existing } : {};
    Object.keys(raw).forEach((key) => {
      if (key === 'id' || key === 'tags') return;
      const val = raw[key];
      if (val !== undefined && val !== null && val !== '') {
        merged[key] = typeof val === 'string' ? val.trim() : val;
      }
    });
    merged.id = id;

    if (merged.lat !== undefined && merged.lat !== '') {
      merged.lat = Number(merged.lat);
    }
    if (merged.lng !== undefined && merged.lng !== '') {
      merged.lng = Number(merged.lng);
    }

    merged.tags = parseStoreTags(raw.tags, existing && existing.tags);

    if (!merged.status) {
      merged.status = 'active';
    }

    if (!existing) {
      if (!merged.name || !Number.isFinite(merged.lat) || !Number.isFinite(merged.lng)) {
        return null;
      }
    }

    return merged;
  }

  function formatTimestampToDate(ts) {
    if (!ts) return '';
    const match = String(ts).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (!match) return '';
    const [, y, m, d] = match;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function getRowCellValue(row, primaryKey, fallbackKeys = []) {
    const candidates = [primaryKey, ...fallbackKeys].filter(Boolean);
    for (const key of candidates) {
      if (row[key] !== undefined && row[key] !== null) {
        const val = String(row[key]).trim();
        if (val !== '') return val;
      }
    }
    return '';
  }

  async function loadStoreMasterFromCsv(storeMap) {
    const csvUrl = (CONFIG.STORE_MASTER_CSV_URL || '').trim();
    if (!csvUrl) {
      throw new Error('js/config.js の STORE_MASTER_CSV_URL が設定されていません');
    }

    const cacheBuster = csvUrl.includes('?') ? `&_t=${Date.now()}` : `?_t=${Date.now()}`;
    const res = await fetch(`${csvUrl}${cacheBuster}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`店舗マスタCSVの読み込みに失敗しました (HTTP ${res.status})`);
    }
    const csvText = await res.text();
    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true
    });

    const cols = CONFIG.STORE_MASTER_CSV_COLUMNS || {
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
    };

    const fields = (parsed.meta && Array.isArray(parsed.meta.fields)) ? parsed.meta.fields : [];
    const idCandidates = [cols.id, 'id', 'ID', '店舗id', '店舗ID'].filter(Boolean);
    const hasIdHeader = fields.some((f) => idCandidates.includes(String(f || '').trim()));

    let rowsToProcess = parsed.data || [];
    if (!hasIdHeader) {
      // 1行目にヘッダー行がなく直接データが入っている場合、固定列順でマッピングする
      const positionalParsed = Papa.parse(csvText, {
        header: false,
        skipEmptyLines: true
      });
      const positionalKeys = [
        cols.id || 'id',
        cols.name || 'name',
        cols.branch || 'branch',
        cols.prefecture || 'prefecture',
        cols.lat || 'lat',
        cols.lng || 'lng',
        cols.address || 'address',
        cols.access || 'access',
        cols.hours || 'hours',
        cols.closed || 'closed',
        cols.notes || 'notes',
        cols.awards || 'awards',
        cols.features || 'features',
        cols.tags || 'tags',
        cols.status || 'status',
        cols.updatedAt || 'updated_at'
      ];
      rowsToProcess = (positionalParsed.data || []).map((cells) => {
        const obj = {};
        positionalKeys.forEach((key, idx) => {
          obj[key] = cells[idx] !== undefined ? cells[idx] : '';
        });
        return obj;
      });
    }

    let appliedRows = 0;
    let latestDate = '';

    rowsToProcess.forEach((row) => {
      const rawId = getRowCellValue(row, cols.id, ['ID', '店舗id', '店舗ID']);
      const storeId = Number(rawId);
      if (!Number.isFinite(storeId) || storeId <= 0) return;

      const rawStore = {
        id: storeId,
        name: getRowCellValue(row, cols.name, ['店名', '店舗名']),
        branch: getRowCellValue(row, cols.branch, ['対象店舗', '支店', 'エリア']),
        prefecture: getRowCellValue(row, cols.prefecture, ['都道府県', '都県']),
        lat: getRowCellValue(row, cols.lat, ['緯度']),
        lng: getRowCellValue(row, cols.lng, ['経度']),
        address: getRowCellValue(row, cols.address, ['住所']),
        access: getRowCellValue(row, cols.access, ['アクセス', '最寄駅・アクセス', '最寄駅']),
        hours: getRowCellValue(row, cols.hours, ['営業時間']),
        closed: getRowCellValue(row, cols.closed, ['定休日']),
        notes: getRowCellValue(row, cols.notes, ['注意点', '予約・注意点', '備考', 'メモ']),
        awards: getRowCellValue(row, cols.awards, ['受賞歴', '競技会実績・品評会背景']),
        features: getRowCellValue(row, cols.features, ['特徴', '焙煎機・抽出・特徴']),
        tags: getRowCellValue(row, cols.tags, ['タグ']),
        status: getRowCellValue(row, cols.status, ['ステータス', '営業状況'])
      };

      const existing = storeMap.get(storeId);
      const normalized = normalizeIncomingStore(rawStore, existing);
      if (normalized) {
        storeMap.set(normalized.id, normalized);
        appliedRows++;

        const rowDate = formatTimestampToDate(
          getRowCellValue(row, cols.updatedAt, ['更新日', '最終更新日', 'タイムスタンプ'])
        );
        if (rowDate && rowDate > latestDate) {
          latestDate = rowDate;
        }
      }
    });

    return { appliedRows, latestDate };
  }

  async function loadStores() {
    const storeMap = new Map();
    const { latestDate } = await loadStoreMasterFromCsv(storeMap);

    state.lastUpdated = latestDate || '';
    state.stores = Array.from(storeMap.values()).sort((a, b) => a.id - b.id);

    dom.lastUpdatedBadge.textContent = state.lastUpdated
      ? `データ更新: ${state.lastUpdated}`
      : 'データ読込済';

    const prevPref = state.filters.prefecture;
    populatePrefectureSelect();
    if (prevPref) {
      dom.prefectureSelect.value = prevPref;
    }
    populateTagChips();
  }

  function extractStoreIdFromLabel(rawLabel) {
    if (!rawLabel) return null;
    const match = String(rawLabel).match(/^\s*(\d+)\s*[:：]/);
    return match ? Number(match[1]) : null;
  }

  function setVisitsFromList(visitList) {
    const mapById = new Map();
    visitList.forEach((v) => {
      if (!Number.isFinite(v.storeId)) return;
      if (!mapById.has(v.storeId)) {
        mapById.set(v.storeId, []);
      }
      mapById.get(v.storeId).push(v);
    });

    mapById.forEach((list) => {
      list.sort((a, b) => {
        const dateA = a.visitDate || a.timestamp || '';
        const dateB = b.visitDate || b.timestamp || '';
        return dateB.localeCompare(dateA);
      });
    });

    state.visitsByStoreId = mapById;
  }

  async function loadVisitLogs({ showFeedback = false } = {}) {
    if (state.usingDemoLogs) {
      setVisitsFromList(DEMO_VISITS);
      updateSyncStatus('デモログ表示中', 'is-demo');
      return;
    }

    const csvUrl = (CONFIG.VISIT_LOG_CSV_URL || '').trim();
    if (!csvUrl) {
      state.visitsByStoreId = new Map();
      updateSyncStatus('CSV未設定（？から設定）', '');
      if (showFeedback) {
        showToast('js/config.js の VISIT_LOG_CSV_URL が未設定です');
      }
      return;
    }

    dom.refreshLogsBtn.classList.add('spinning');
    updateSyncStatus('訪問ログ同期中...', '');

    try {
      const cacheBuster = csvUrl.includes('?') ? `&_t=${Date.now()}` : `?_t=${Date.now()}`;
      const res = await fetch(`${csvUrl}${cacheBuster}`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const csvText = await res.text();
      const parsed = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true
      });

      const cols = CONFIG.CSV_COLUMNS || {
        timestamp: 'タイムスタンプ',
        store: '店舗',
        visitDate: '訪問日',
        rating: '評価',
        beans: '注文した豆',
        brewMethod: '抽出法',
        memo: '感想メモ'
      };

      const visits = [];
      (parsed.data || []).forEach((row) => {
        const storeRaw = row[cols.store] || '';
        const storeId = extractStoreIdFromLabel(storeRaw);
        if (!storeId) return;

        const ratingNum = Number(row[cols.rating]);
        visits.push({
          storeId,
          timestamp: (row[cols.timestamp] || '').trim(),
          visitDate: (row[cols.visitDate] || '').trim(),
          rating: Number.isFinite(ratingNum) ? Math.max(0, Math.min(5, ratingNum)) : 0,
          beans: (row[cols.beans] || '').trim(),
          brewMethod: (row[cols.brewMethod] || '').trim(),
          memo: (row[cols.memo] || '').trim()
        });
      });

      setVisitsFromList(visits);
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      updateSyncStatus(`ログ同期済 (${hhmm})`, 'is-synced');

      if (showFeedback) {
        showToast(`訪問ログを更新しました（${visits.length}件）`);
      }
    } catch (err) {
      console.error('CSV load error:', err);
      updateSyncStatus('ログ読込エラー', '');
      if (showFeedback) {
        showToast('訪問ログCSVの読み込みに失敗しました');
      }
    } finally {
      dom.refreshLogsBtn.classList.remove('spinning');
    }
  }

  function updateSyncStatus(text, className) {
    dom.syncStatusText.textContent = text;
    dom.syncStatusText.className = 'sync-status';
    if (className) {
      dom.syncStatusText.classList.add(className);
    }
  }

  /* ========================================================================
     Filter Controls & Filtering Logic
     ======================================================================== */

  function populatePrefectureSelect() {
    const countsByPref = new Map();
    state.stores.forEach((s) => {
      if (!s.prefecture) return;
      countsByPref.set(s.prefecture, (countsByPref.get(s.prefecture) || 0) + 1);
    });

    dom.prefectureSelect.innerHTML = `<option value="">すべての都道府県 (${countsByPref.size})</option>`;

    REGIONS.forEach((region) => {
      const availablePrefs = region.prefectures.filter((p) => countsByPref.has(p));
      if (availablePrefs.length === 0) return;
      const optgroup = document.createElement('optgroup');
      optgroup.label = region.name;
      availablePrefs.forEach((pref) => {
        const option = document.createElement('option');
        option.value = pref;
        option.textContent = `${pref} (${countsByPref.get(pref)})`;
        optgroup.appendChild(option);
      });
      dom.prefectureSelect.appendChild(optgroup);
    });
  }

  function populateTagChips() {
    const tagCounts = new Map();
    state.stores.forEach((s) => {
      (s.tags || []).forEach((tag) => {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      });
    });

    const sortedTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
      .map(([tag]) => tag);

    dom.tagChips.innerHTML = '';
    sortedTags.forEach((tag) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = state.filters.tags.has(tag) ? 'tag-chip active' : 'tag-chip';
      btn.dataset.tag = tag;
      btn.textContent = tag;
      btn.addEventListener('click', () => {
        if (state.filters.tags.has(tag)) {
          state.filters.tags.delete(tag);
          btn.classList.remove('active');
        } else {
          state.filters.tags.add(tag);
          btn.classList.add('active');
        }
        renderAll();
      });
      dom.tagChips.appendChild(btn);
    });
  }

  function getFilteredStores() {
    const { query, visitStatus, prefecture, tags, showClosed, sort } = state.filters;
    const q = query.trim().toLowerCase();

    const filtered = state.stores.filter((store) => {
      const isClosed = store.status && store.status !== 'active';
      if (!showClosed && isClosed) return false;

      if (prefecture && store.prefecture !== prefecture) return false;

      const stats = getStoreStats(store.id);
      if (visitStatus === 'visited' && !stats.visited) return false;
      if (visitStatus === 'unvisited' && stats.visited) return false;

      if (tags.size > 0) {
        const storeTags = new Set(store.tags || []);
        for (const t of tags) {
          if (!storeTags.has(t)) return false;
        }
      }

      if (q) {
        const haystack = [
          store.name,
          store.branch,
          store.prefecture,
          store.address,
          store.access,
          store.awards,
          store.features,
          store.notes,
          ...(store.tags || [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      if (sort === 'prefecture') {
        const orderA = PREFECTURE_ORDER.has(a.prefecture) ? PREFECTURE_ORDER.get(a.prefecture) : 99;
        const orderB = PREFECTURE_ORDER.has(b.prefecture) ? PREFECTURE_ORDER.get(b.prefecture) : 99;
        if (orderA !== orderB) return orderA - orderB;
        return a.id - b.id;
      }
      if (sort === 'rating') {
        const statA = getStoreStats(a.id);
        const statB = getStoreStats(b.id);
        if (statB.avgRating !== statA.avgRating) return statB.avgRating - statA.avgRating;
        if (statB.count !== statA.count) return statB.count - statA.count;
        return a.id - b.id;
      }
      if (sort === 'visits') {
        const statA = getStoreStats(a.id);
        const statB = getStoreStats(b.id);
        if (statB.count !== statA.count) return statB.count - statA.count;
        return a.id - b.id;
      }
      return a.id - b.id;
    });

    return filtered;
  }

  function hasActiveFilters() {
    return Boolean(
      state.filters.query.trim() ||
      state.filters.visitStatus !== 'all' ||
      state.filters.prefecture ||
      state.filters.tags.size > 0 ||
      state.filters.showClosed
    );
  }

  function resetFilters() {
    state.filters.query = '';
    state.filters.visitStatus = 'all';
    state.filters.prefecture = '';
    state.filters.tags.clear();
    state.filters.showClosed = false;

    dom.searchInput.value = '';
    dom.searchClearBtn.classList.add('hidden');
    dom.prefectureSelect.value = '';
    dom.showClosedToggle.checked = false;

    dom.visitTabs.forEach((tab) => {
      const active = tab.dataset.visitFilter === 'all';
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    dom.tagChips.querySelectorAll('.tag-chip.active').forEach((el) => el.classList.remove('active'));

    renderAll();
  }

  /* ========================================================================
     Rendering UI (Stats, Store List, Store Detail)
     ======================================================================== */

  function renderGlobalStats() {
    const activeStores = state.stores.filter((s) => !s.status || s.status === 'active');
    const visitedStoreIds = new Set();
    const visitedPrefectures = new Set();
    let totalVisits = 0;

    state.stores.forEach((store) => {
      const visits = getStoreVisits(store.id);
      if (visits.length > 0) {
        visitedStoreIds.add(store.id);
        if (store.prefecture) visitedPrefectures.add(store.prefecture);
        totalVisits += visits.length;
      }
    });

    dom.statVisited.textContent = String(visitedStoreIds.size);
    dom.statTotal.textContent = `/ ${activeStores.length}`;
    dom.statPrefectures.textContent = String(visitedPrefectures.size);
    dom.statVisits.textContent = String(totalVisits);

    if (dom.statProgressFill) {
      const pct = activeStores.length > 0
        ? Math.min(100, Math.round((visitedStoreIds.size / activeStores.length) * 100))
        : 0;
      dom.statProgressFill.style.width = `${pct}%`;
    }
  }

  function renderStoreList(filteredStores) {
    dom.resultsCount.textContent = `${filteredStores.length}件表示`;
    dom.resetFiltersBtn.classList.toggle('hidden', !hasActiveFilters());

    updateMobileSheetSummary(filteredStores.length);

    if (filteredStores.length === 0) {
      dom.storeList.innerHTML = `
        <div class="empty-state">
          条件に一致する店舗が見つかりませんでした。<br>
          検索ワードやフィルター条件を変更してみてください。
        </div>
      `;
      return;
    }

    const fragment = document.createDocumentFragment();
    filteredStores.forEach((store) => {
      const stats = getStoreStats(store.id);
      const isClosed = store.status && store.status !== 'active';
      const isSelected = state.selectedStoreId === store.id;

      const card = document.createElement('article');
      card.className = `store-card${isClosed ? ' is-closed' : ''}${isSelected ? ' is-selected' : ''}`;
      card.dataset.storeId = String(store.id);
      card.setAttribute('role', 'listitem');

      let badgeHtml = '';
      if (isClosed) {
        badgeHtml = `<span class="visit-badge closed-status">${escapeHtml(getStatusLabel(store.status))}</span>`;
      } else if (stats.visited) {
        badgeHtml = `<span class="visit-badge visited">✓ ${stats.count}回${stats.avgRating ? ` · ★${stats.avgRating.toFixed(1)}` : ''}</span>`;
      }

      const tagsText = (store.tags || []).map(escapeHtml).join(' · ');
      const rowIndex = String(store.id).padStart(2, '0');

      card.innerHTML = `
        <div class="store-row-index">${rowIndex}</div>
        <div class="store-row-body">
          <div class="store-card-top">
            <span class="store-pref-label">${escapeHtml(store.prefecture)}</span>
            ${badgeHtml}
          </div>
          <h3 class="store-card-name">${escapeHtml(store.name)}</h3>
          ${store.branch ? `<div class="store-card-branch">${escapeHtml(store.branch)}</div>` : ''}
          ${
            store.access || store.hours
              ? `<div class="store-card-meta">
                  ${store.access ? `<div class="store-meta-line"><span class="meta-key">ACCESS</span><span>${escapeHtml(store.access)}</span></div>` : ''}
                  ${store.hours ? `<div class="store-meta-line"><span class="meta-key">HOURS</span><span>${escapeHtml(store.hours)}</span></div>` : ''}
                </div>`
              : ''
          }
          ${store.awards ? `<div class="store-card-award">${escapeHtml(store.awards)}</div>` : ''}
          ${tagsText ? `<div class="store-card-tags">${tagsText}</div>` : ''}
        </div>
      `;

      card.addEventListener('click', () => {
        openStoreDetail(store.id, true);
      });

      fragment.appendChild(card);
    });

    dom.storeList.innerHTML = '';
    dom.storeList.appendChild(fragment);
  }

  function highlightSelectedCard(storeId) {
    dom.storeList.querySelectorAll('.store-card').forEach((el) => {
      el.classList.toggle('is-selected', Number(el.dataset.storeId) === storeId);
    });
  }

  function focusStoreOnMap(storeId, openPopup = true) {
    const store = state.stores.find((s) => s.id === storeId);
    if (!store) return;

    const targetZoom = CONFIG.MAP_FOCUS_ZOOM || 15;
    const marker = markersByStoreId.get(storeId);

    if (marker && markerClusterGroup.hasLayer(marker)) {
      markerClusterGroup.zoomToShowLayer(marker, () => {
        map.setView([store.lat, store.lng], Math.max(map.getZoom(), targetZoom), { animate: true });
        if (openPopup) marker.openPopup();
      });
    } else {
      map.setView([store.lat, store.lng], targetZoom, { animate: true });
    }
  }

  function openStoreDetail(storeId, shouldFocusMap = true) {
    const store = state.stores.find((s) => s.id === storeId);
    if (!store) return;

    state.selectedStoreId = storeId;
    highlightSelectedCard(storeId);

    const visits = getStoreVisits(storeId);
    const stats = getStoreStats(storeId);
    const isClosed = store.status && store.status !== 'active';

    let statusBadge = '';
    if (isClosed) {
      statusBadge = `<span class="visit-badge closed-status">${escapeHtml(getStatusLabel(store.status))}</span>`;
    } else if (stats.visited) {
      statusBadge = `<span class="visit-badge visited">✓ ${stats.count}回訪問${stats.avgRating ? ` · 平均 ★${stats.avgRating.toFixed(1)}` : ''}</span>`;
    }

    const tagsText = (store.tags || []).map(escapeHtml).join(' · ');
    const indexLabel = `NO.${String(store.id).padStart(2, '0')}`;

    const visitsHtml = visits.length > 0
      ? visits
          .map(
            (v) => `
          <article class="visit-log-entry">
            <div class="visit-log-header">
              <span class="visit-log-date">${escapeHtml(v.visitDate || v.timestamp || '日付未記入')}</span>
              ${v.rating ? `<span class="rating-stars" aria-label="評価 ${v.rating}">${renderStars(v.rating)}</span>` : ''}
            </div>
            ${
              v.beans || v.brewMethod
                ? `<div class="visit-log-meta">
                    ${v.beans ? `<div class="store-meta-line"><span class="meta-key">BEANS</span><span>${escapeHtml(v.beans)}</span></div>` : ''}
                    ${v.brewMethod ? `<div class="store-meta-line"><span class="meta-key">METHOD</span><span>${escapeHtml(v.brewMethod)}</span></div>` : ''}
                  </div>`
                : ''
            }
            ${v.memo ? `<p class="visit-log-memo">${escapeHtml(v.memo)}</p>` : ''}
          </article>
        `
          )
          .join('')
      : '<div class="empty-state" style="padding: 18px 0;">まだ訪問記録がありません。<br>上のボタンからGoogleフォームで記録できます。</div>';

    dom.detailContent.innerHTML = `
      <section class="detail-hero">
        <div class="detail-eyebrow-row">
          <span class="detail-eyebrow">${indexLabel} · ${escapeHtml(store.prefecture)}</span>
          ${statusBadge}
        </div>
        <h2 class="detail-name">${escapeHtml(store.name)}</h2>
        ${store.branch ? `<p class="detail-branch">${escapeHtml(store.branch)}</p>` : ''}
        <div class="detail-cta-row">
          <button type="button" class="btn-primary" id="detail-add-visit-btn">この店の訪問記録を追加</button>
          <a href="${buildGoogleMapsUrl(store)}" target="_blank" rel="noopener" class="btn-secondary">Googleマップ</a>
        </div>
      </section>

      <section class="detail-section">
        <h3 class="detail-section-title">INFORMATION</h3>
        <dl class="info-dl">
          <dt>住所</dt><dd>${escapeHtml(store.address || '-')}</dd>
          <dt>アクセス</dt><dd>${escapeHtml(store.access || '-')}</dd>
          <dt>営業時間</dt><dd>${escapeHtml(store.hours || '-')}</dd>
          <dt>定休日</dt><dd>${escapeHtml(store.closed || '-')}</dd>
        </dl>
        ${store.notes ? `<div class="detail-note-callout"><strong>NOTE:</strong> ${escapeHtml(store.notes)}</div>` : ''}
      </section>

      ${
        store.awards || store.features || tagsText
          ? `<section class="detail-section">
              <h3 class="detail-section-title">AWARDS &amp; PROFILE</h3>
              <dl class="info-dl">
                ${store.awards ? `<dt>受賞・実績</dt><dd>${escapeHtml(store.awards)}</dd>` : ''}
                ${store.features ? `<dt>特徴</dt><dd>${escapeHtml(store.features)}</dd>` : ''}
                ${tagsText ? `<dt>キーワード</dt><dd class="detail-tags-text">${tagsText}</dd>` : ''}
              </dl>
            </section>`
          : ''
      }

      <section class="detail-section detail-journal-section">
        <h3 class="detail-section-title">
          <span>TASTING JOURNAL</span>
          <span class="journal-count">${visits.length} ENTRIES</span>
        </h3>
        <div class="visit-log-list">${visitsHtml}</div>
      </section>
    `;

    const addVisitBtn = document.getElementById('detail-add-visit-btn');
    if (addVisitBtn) {
      addVisitBtn.addEventListener('click', () => handleOpenVisitForm(store));
    }

    dom.listView.classList.add('hidden');
    dom.detailView.classList.remove('hidden');
    dom.detailContent.scrollTop = 0;

    if (isMobileViewport()) {
      setSheetExpanded(true);
    } else if (dom.appShell.classList.contains('sidebar-collapsed')) {
      dom.appShell.classList.remove('sidebar-collapsed');
      setTimeout(() => map.invalidateSize(), 300);
    }

    if (shouldFocusMap) {
      focusStoreOnMap(storeId, true);
    }
  }

  function closeStoreDetail() {
    dom.detailView.classList.add('hidden');
    dom.listView.classList.remove('hidden');
  }

  function handleOpenVisitForm(store) {
    const url = buildPrefillFormUrl(store);
    if (!url) {
      showToast('GoogleフォームURLが未設定です。連携ガイドをご確認ください。', 3600);
      openGuideModal();
      return;
    }
    window.open(url, '_blank', 'noopener');
  }

  function renderAll() {
    const filteredStores = getFilteredStores();
    renderGlobalStats();
    renderStoreList(filteredStores);
    renderMapMarkers(filteredStores);

    if (!dom.detailView.classList.contains('hidden') && state.selectedStoreId != null) {
      openStoreDetail(state.selectedStoreId, false);
    }
  }

  /* ========================================================================
     Modal & Geolocation
     ======================================================================== */

  function openGuideModal() {
    dom.loadDemoLogsBtn.classList.toggle('hidden', state.usingDemoLogs);
    dom.clearDemoLogsBtn.classList.toggle('hidden', !state.usingDemoLogs);
    dom.guideModal.classList.remove('hidden');
  }

  function closeGuideModal() {
    dom.guideModal.classList.add('hidden');
  }

  function locateUser() {
    if (!navigator.geolocation) {
      showToast('このブラウザは位置情報に対応していません');
      return;
    }
    showToast('現在地を取得しています...', 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (userLocationMarker) {
          userLocationMarker.setLatLng([latitude, longitude]);
        } else {
          userLocationMarker = L.circleMarker([latitude, longitude], {
            radius: 8,
            color: '#ffffff',
            weight: 3,
            fillColor: '#2563eb',
            fillOpacity: 0.95
          })
            .addTo(map)
            .bindPopup('現在地');
        }
        map.setView([latitude, longitude], 13, { animate: true });
      },
      () => {
        showToast('現在地を取得できませんでした（位置情報の許可を確認してください）');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  /* ========================================================================
     Event Binding
     ======================================================================== */

  function bindEvents() {
    // Search input
    dom.searchInput.addEventListener('input', (e) => {
      state.filters.query = e.target.value;
      dom.searchClearBtn.classList.toggle('hidden', !state.filters.query);
      renderAll();
    });

    dom.searchClearBtn.addEventListener('click', () => {
      state.filters.query = '';
      dom.searchInput.value = '';
      dom.searchClearBtn.classList.add('hidden');
      dom.searchInput.focus();
      renderAll();
    });

    // Visit status tabs
    dom.visitTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        state.filters.visitStatus = tab.dataset.visitFilter;
        dom.visitTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderAll();
      });
    });

    // Prefecture select
    dom.prefectureSelect.addEventListener('change', (e) => {
      state.filters.prefecture = e.target.value;
      renderAll();
      if (state.filters.prefecture) {
        fitMapToFilteredStores();
      }
    });

    // Sort select
    dom.sortSelect.addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderAll();
    });

    // Show closed toggle
    dom.showClosedToggle.addEventListener('change', (e) => {
      state.filters.showClosed = e.target.checked;
      renderAll();
    });

    // Reset filters
    dom.resetFiltersBtn.addEventListener('click', resetFilters);

    // Detail navigation
    dom.detailBackBtn.addEventListener('click', closeStoreDetail);
    dom.detailFocusMapBtn.addEventListener('click', () => {
      if (state.selectedStoreId != null) {
        if (isMobileViewport()) {
          setSheetExpanded(false);
        }
        focusStoreOnMap(state.selectedStoreId, true);
      }
    });

    // Tile switcher
    dom.tileBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTileLayer(btn.dataset.tile));
    });

    // Map tools
    dom.fitBoundsBtn.addEventListener('click', fitMapToFilteredStores);
    dom.locateMeBtn.addEventListener('click', locateUser);

    // Desktop sidebar collapse
    dom.sidebarCollapseBtn.addEventListener('click', () => {
      dom.appShell.classList.toggle('sidebar-collapsed');
      setTimeout(() => map.invalidateSize(), 300);
    });

    // Mobile bottom sheet handle
    dom.sheetHandleBtn.addEventListener('click', () => {
      setSheetExpanded(!state.sheetExpanded);
    });

    // Refresh logs & store updates
    dom.refreshLogsBtn.addEventListener('click', async () => {
      await loadStores();
      await loadVisitLogs({ showFeedback: true });
      renderAll();
    });

    // Guide modal
    dom.openGuideBtn.addEventListener('click', openGuideModal);
    dom.closeGuideBtn.addEventListener('click', closeGuideModal);
    dom.guideModal.addEventListener('click', (e) => {
      if (e.target === dom.guideModal) closeGuideModal();
    });

    dom.loadDemoLogsBtn.addEventListener('click', async () => {
      state.usingDemoLogs = true;
      await loadVisitLogs();
      renderAll();
      closeGuideModal();
      showToast('サンプル訪問ログを読み込みました');
    });

    dom.clearDemoLogsBtn.addEventListener('click', async () => {
      state.usingDemoLogs = false;
      await loadVisitLogs();
      renderAll();
      closeGuideModal();
      showToast('サンプル訪問ログを解除しました');
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.guideModal.classList.contains('hidden')) {
          closeGuideModal();
        } else if (!dom.detailView.classList.contains('hidden')) {
          closeStoreDetail();
        }
      }
    });
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */

  async function init() {
    cacheDom();
    initMap();
    bindEvents();

    try {
      await loadStores();
      await loadVisitLogs();
      renderAll();
      fitMapToFilteredStores();
    } catch (err) {
      console.error(err);
      dom.storeList.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}<br>js/config.js の STORE_MASTER_CSV_URL やスプレッドシートの公開設定をご確認ください。</div>`;
      showToast('店舗マスタの読み込みに失敗しました');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
