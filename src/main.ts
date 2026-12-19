import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './style.css';
import {
  getCanChiYear,
  getMonthCalendarGrid,
  getShortWeekday,
  getWeekdayName,
  resolveMemorialsForYear,
  solarToLunar
} from './lunar';
import { generateIcs } from './ics';
import {
  createMemorialId,
  decodeMemorialsFromBase64,
  DEFAULT_FILE_NAME,
  downloadTextFile,
  encodeMemorialsToBase64,
  loadFromLocalCache,
  openLocalFile,
  saveLocalFile,
  saveToLocalCache,
  type ParsedMemorialFile
} from './storage';
import {
  clearDriveSyncConfig,
  GOOGLE_APPS_SCRIPT_MANIFEST,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  loadDriveSyncConfig,
  pullFromDrive,
  pushToDrive,
  saveDriveSyncConfig,
  validateDriveSyncConfig,
  verifyDriveSyncConfig,
  type DriveSyncConfig
} from './driveSync';
import type { CalendarCell, MemorialEvent, ResolvedMemorial, SolarDate } from './types';
import { createPwaController, type InstallMode } from './pwa';

type TabName = 'calendar' | 'memorials' | 'export';
type ModalTabName = 'file-transfer' | 'drive';

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const SYNC_META_KEY = 'alhomnay.syncMeta.v1';

interface SyncMeta {
  dirty: boolean;
  syncedTarget: 'none' | 'file' | 'drive';
  fileName: string;
}

function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return { dirty: false, syncedTarget: 'none', fileName: DEFAULT_FILE_NAME };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    const syncedTarget =
      parsed.syncedTarget === 'file' || parsed.syncedTarget === 'drive'
        ? parsed.syncedTarget
        : 'none';
    const fileName =
      typeof parsed.fileName === 'string' && parsed.fileName.trim()
        ? parsed.fileName.trim()
        : DEFAULT_FILE_NAME;
    return {
      dirty: Boolean(parsed.dirty),
      syncedTarget,
      fileName
    };
  } catch {
    return { dirty: false, syncedTarget: 'none', fileName: DEFAULT_FILE_NAME };
  }
}

function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

function getSystemToday(): SolarDate {
  const now = new Date();
  return {
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear()
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLunarDayCell(cell: CalendarCell): string {
  const leapSuffix = cell.lunar.isLeap ? 'N' : '';
  if (cell.lunar.day === 1 || cell.solar.day === 1) {
    return `${cell.lunar.day}/${cell.lunar.month}${leapSuffix}`;
  }
  return String(cell.lunar.day);
}

function getMonthLunarSubtitle(cells: CalendarCell[]): string {
  const monthCells = cells.filter((c) => c.isCurrentMonth);
  if (monthCells.length === 0) return '';
  const first = monthCells[0].lunar;
  const last = monthCells[monthCells.length - 1].lunar;

  const fmtMonth = (m: number, leap: boolean) => (leap ? `${m} nhuận` : `${m}`);
  const m1 = fmtMonth(first.month, first.isLeap);
  const m2 = fmtMonth(last.month, last.isLeap);

  if (first.year === last.year) {
    if (first.month === last.month && first.isLeap === last.isLeap) {
      return `Tháng ${m1} năm ${getCanChiYear(first.year)}`;
    }
    return `Tháng ${m1} – ${m2} năm ${getCanChiYear(first.year)}`;
  }
  return `Tháng ${m1} (${getCanChiYear(first.year)}) – ${m2} (${getCanChiYear(last.year)})`;
}

function isMobileViewport(): boolean {
  return window.innerWidth <= 768;
}

function svgIcon(paths: string): string {
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const ICONS = {
  calendar: svgIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  flame: svgIcon('<path d="M12 2c1.5 2.5 3.5 4.2 3.5 7a3.5 3.5 0 1 1-7 0c0-1.6.7-3 1.8-4.2C10.9 3.9 11.6 3 12 2Z"/><path d="M12 12.5v9.5M8 22h8"/>'),
  download: svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>'),
  cloud: svgIcon('<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>'),
  cloudDown: svgIcon('<path d="M12 13v8M9 18l3 3 3-3"/><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/>'),
  cloudUp: svgIcon('<path d="M12 13v8M15 16l-3-3-3 3"/><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/>'),
  settings: svgIcon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"/>'),
  edit: svgIcon('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  trash: svgIcon('<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>'),
  close: svgIcon('<path d="M18 6 6 18M6 6l12 12"/>')
};

const DEFAULT_SAMPLE_EVENTS: MemorialEvent[] = [];

let today = getSystemToday();

interface AppState {
  viewYear: number;
  viewMonth: number;
  selectedSolar: SolarDate;
  exportYear: number;
  activeTab: TabName;
  memorials: MemorialEvent[];
  editingId: string | null;
  confirmDeleteId: string | null;
  fileName: string;
  fileHandle: FileSystemFileHandle | null;
  dirty: boolean;
  syncedTarget: 'none' | 'file' | 'drive';
  driveConfig: DriveSyncConfig | null;
  pendingDriveUrl: string | null;
  driveBusy: 'idle' | 'pull' | 'push';
}

const cached = loadFromLocalCache();
const savedMeta = loadSyncMeta();
const state: AppState = {
  viewYear: today.year,
  viewMonth: today.month,
  selectedSolar: { ...today },
  exportYear: today.year,
  activeTab: 'calendar',
  memorials: cached ?? DEFAULT_SAMPLE_EVENTS,
  editingId: null,
  confirmDeleteId: null,
  fileName: savedMeta.fileName,
  fileHandle: null,
  dirty: savedMeta.dirty,
  syncedTarget: savedMeta.syncedTarget,
  driveConfig: loadDriveSyncConfig(),
  pendingDriveUrl: null,
  driveBusy: 'idle'
};

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Missing #app root element');
}

appRoot.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <h1>Âm Lịch Hôm Nay</h1>
        <p class="brand-sub">Lịch âm Việt Nam (UTC+7) &amp; Nhắc ngày giỗ Google Calendar</p>
      </div>

      <div class="sync-bar" aria-label="Đồng bộ và sao lưu dữ liệu">
        <span class="sync-status">
          <span class="status-dot" id="syncDot"></span>
          <span class="sync-status-text" id="syncText"></span>
        </span>
        <button type="button" class="btn btn-sm" id="btnOpenFile">Mở file</button>
        <button type="button" class="btn btn-sm" id="btnSaveFile">Lưu file</button>
        <span class="sync-divider" id="syncDivider" aria-hidden="true"></span>
        <span class="drive-actions-inline" id="desktopDriveBar"></span>
        <button type="button" class="btn btn-sm mobile-top-sync-btn" id="btnMobileTopSync" aria-label="Mở cài đặt đồng bộ">
          <span class="status-dot" id="mobileTopSyncDot"></span>
          <span id="mobileTopSyncText">Đồng bộ</span>
        </button>
        <button type="button" class="btn btn-sm" id="btnInstallApp" hidden>${ICONS.download}<span>Cài app</span></button>
      </div>
    </header>

    <main class="main-grid">
      <section class="card tab-active" data-tab-panel="calendar" aria-label="Lịch âm dương theo tháng">
        <div class="card-header">
          <div class="cal-nav">
            <div class="cal-title-group" aria-live="polite">
              <h2 class="cal-month-title" id="calMonthTitle"></h2>
              <span class="cal-lunar-subtitle" id="calLunarSubtitle"></span>
            </div>
            <div class="cal-controls">
              <div class="cal-jump">
                <select class="select select-compact" id="calMonthSelect" aria-label="Chọn tháng dương lịch"></select>
                <select class="select select-compact" id="calYearSelect" aria-label="Chọn năm dương lịch"></select>
              </div>
              <button type="button" class="btn btn-sm" id="btnPrevMonth">‹ Trước</button>
              <button type="button" class="btn btn-sm" id="btnToday">Về hôm nay</button>
              <button type="button" class="btn btn-sm" id="btnNextMonth">Sau ›</button>
            </div>
          </div>
        </div>

        <div class="selected-bar">
          <div class="selected-info">
            <span class="selected-lunar" id="selectedLunar"></span>
            <span class="selected-solar" id="selectedSolar"></span>
            <span class="selected-gio-note" id="selectedGioNote" style="display: none;"></span>
          </div>
          <button type="button" class="btn btn-sm" id="btnQuickAdd">+ Thêm ngày giỗ vào ngày này</button>
        </div>

        <div class="card-body">
          <div class="cal-weekdays">
            <div class="cal-weekday">T2</div>
            <div class="cal-weekday">T3</div>
            <div class="cal-weekday">T4</div>
            <div class="cal-weekday">T5</div>
            <div class="cal-weekday">T6</div>
            <div class="cal-weekday">T7</div>
            <div class="cal-weekday weekend">CN</div>
          </div>

          <div class="cal-grid" id="calGrid"></div>

          <div class="cal-legend">
            <span class="legend-item"><span class="legend-swatch swatch-today" aria-hidden="true"></span> Hôm nay</span>
            <span class="legend-item"><span class="legend-swatch swatch-special" aria-hidden="true">1/15</span> Mùng 1 / Rằm</span>
            <span class="legend-item"><span class="legend-swatch swatch-gio" aria-hidden="true"></span> Ngày có giỗ</span>
          </div>
        </div>
      </section>

      <div class="right-stack">
        <section class="card" data-tab-panel="memorials" aria-label="Danh sách ngày giỗ">
          <div class="card-header">
            <h2 class="card-title">Danh sách Ngày Giỗ (Âm lịch)</h2>
          </div>
          <div class="card-body">
            <form class="add-form" id="addForm">
              <input
                type="text"
                class="input input-name"
                id="inputName"
                aria-label="Tên ngày giỗ"
                placeholder="Tên ngày giỗ (vd: Giỗ Ông Ngoại)"
                maxlength="120"
                required
              />
              <select class="select" id="inputDay" aria-label="Ngày âm lịch"></select>
              <select class="select" id="inputMonth" aria-label="Tháng âm lịch"></select>
              <button type="submit" class="btn btn-primary btn-add">+ Thêm ngày giỗ</button>
            </form>

            <ul class="memorial-list" id="memorialList"></ul>
          </div>
        </section>

        <section class="card" data-tab-panel="export" aria-label="Xuất lịch nhắc Google Calendar">
          <div class="card-header">
            <h2 class="card-title">Xuất Lịch Nhắc Google Calendar (.ics)</h2>
          </div>
          <div class="card-body">
            <div class="export-controls">
              <div class="year-stepper" role="group" aria-label="Chọn năm dương lịch">
                <button type="button" class="year-step-btn" id="btnPrevYear" aria-label="Năm trước">‹</button>
                <span class="year-display" id="exportYearLabel"></span>
                <button type="button" class="year-step-btn" id="btnNextYear" aria-label="Năm sau">›</button>
              </div>
              <span class="remind-note">Sự kiện cả ngày • Nhắc trước 1 tuần (7 ngày)</span>
            </div>

            <div class="preview-table-wrap">
              <table class="preview-table">
                <thead>
                  <tr>
                    <th>Ngày giỗ</th>
                    <th>Âm lịch</th>
                    <th>Dương lịch quy đổi</th>
                  </tr>
                </thead>
                <tbody id="previewBody"></tbody>
              </table>
            </div>

            <div class="preview-cards" id="previewCards"></div>

            <button type="button" class="btn btn-primary export-cta" id="btnExportIcs"></button>
            <p class="export-tip">
              Máy tính: Google Calendar → Cài đặt → Nhập &amp; Xuất → chọn file <code>.ics</code>. Điện thoại: mở trực tiếp file <code>.ics</code> bằng ứng dụng Lịch hoặc nhập trên máy tính.
            </p>
          </div>
        </section>
      </div>
    </main>

    <nav class="bottom-nav" aria-label="Điều hướng chính trên điện thoại">
      <button type="button" class="bottom-tab active" data-tab-target="calendar" aria-current="page">
        <span class="bottom-tab-icon" aria-hidden="true">${ICONS.calendar}</span>
        <span>Lịch</span>
      </button>
      <button type="button" class="bottom-tab" data-tab-target="memorials">
        <span class="bottom-tab-icon" aria-hidden="true">${ICONS.flame}</span>
        <span>Ngày giỗ<span class="tab-count-badge" id="tabCountBadge">0</span></span>
      </button>
      <button type="button" class="bottom-tab" data-tab-target="export">
        <span class="bottom-tab-icon" aria-hidden="true">${ICONS.download}</span>
        <span>Xuất .ics</span>
      </button>
    </nav>
  </div>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <dialog class="drive-dialog" id="driveModal" aria-labelledby="driveDialogTitle">
    <div class="dialog-head">
      <h2 class="dialog-title" id="driveDialogTitle">Đồng bộ &amp; Cài đặt</h2>
      <button type="button" class="btn btn-icon btn-sm" id="btnCloseDriveModal" aria-label="Đóng">${ICONS.close}</button>
    </div>
    <p class="sr-only" id="dialogLiveStatus" role="status" aria-live="polite"></p>
    <div class="dialog-body">
      <p class="modal-sync-status" id="modalSyncStatus"></p>
      <p class="dialog-alert" id="modalActionAlert" role="alert" hidden></p>

      <div class="modal-tabs" role="tablist" aria-label="Chế độ đồng bộ">
        <button type="button" class="modal-tab active" role="tab" aria-selected="true" data-modal-tab="file-transfer">File &amp; Tin nhắn</button>
        <button type="button" class="modal-tab" role="tab" aria-selected="false" data-modal-tab="drive">Google Drive</button>
      </div>

      <div data-modal-panel="file-transfer">
        <div class="dialog-section">
          <div class="dialog-section-head">
            <h3 class="dialog-section-title">Sao lưu file &amp; chuyển qua tin nhắn</h3>
            <button type="button" class="btn btn-sm" id="btnCopyBase64">Sao chép mã</button>
          </div>
          <span class="field-hint">Sao chép chuỗi mã chứa danh sách ngày giỗ và liên kết Drive (không gồm mã bí mật) để gửi qua Zalo hoặc tin nhắn sang máy khác.</span>
          <textarea
            class="input base64-textarea"
            id="base64Input"
            rows="3"
            placeholder="Dán mã nhận được vào đây để nhập danh sách..."
            aria-label="Mã Base64 dữ liệu ngày giỗ"
          ></textarea>
          <p class="dialog-alert is-error" id="base64Alert" role="alert" hidden></p>
          <div class="dialog-actions">
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="btn btn-sm" id="btnModalOpenFile">Mở file .json</button>
              <button type="button" class="btn btn-sm" id="btnModalSaveFile">Lưu file .json</button>
            </div>
            <div class="dialog-actions-right">
              <button type="button" class="btn btn-primary btn-sm" id="btnImportBase64">Nhập danh sách từ mã</button>
            </div>
          </div>
        </div>
      </div>

      <div data-modal-panel="drive" hidden>
        <form class="dialog-section" id="driveConfigForm" novalidate>
          <h3 class="dialog-section-title">Đồng bộ Google Drive cá nhân</h3>
          <div class="modal-drive-actions" id="modalDriveActions" hidden></div>
          <div class="field-group">
            <label class="field-label" for="driveUrlInput">Liên kết đồng bộ Drive (URL Web App)</label>
            <input
              type="url"
              class="input"
              id="driveUrlInput"
              placeholder="https://script.google.com/macros/s/.../exec"
              required
            />
            <span class="field-hint">Chỉ lưu trên trình duyệt máy này, không cần đăng nhập tài khoản Google.</span>
          </div>

          <div class="field-group">
            <label class="field-label" for="driveTokenInput">Mã bí mật</label>
            <div class="token-row">
              <input
                type="password"
                class="input"
                id="driveTokenInput"
                placeholder="Nhập mã bí mật bạn đặt trong script"
                minlength="4"
                required
              />
              <button type="button" class="btn btn-sm" id="btnToggleToken">Hiện</button>
            </div>
          </div>

          <p class="dialog-alert" id="driveFormAlert" role="alert" hidden></p>

          <div class="dialog-actions">
            <button type="button" class="btn btn-sm" id="btnDisconnectDrive" style="display: none; color: var(--crimson);">Ngắt kết nối</button>
            <div class="dialog-actions-right">
              <button type="submit" class="btn btn-primary btn-sm" id="btnSaveDriveConfig">Lưu cấu hình</button>
            </div>
          </div>
        </form>

        <details class="guide-details" style="margin-top: 14px;">
          <summary>Hướng dẫn tạo Google Apps Script bảo mật (khóa quyền drive.file)</summary>
          <p class="field-hint" style="margin: 8px 0 0;">
            Dùng quyền <code>drive.file</code> — Google chặn cứng ở tầng máy chủ, script chỉ đọc/ghi duy nhất file <code>ngay-gio.json</code> trong thư mục <code>AmLichHomNay</code> do chính nó tạo ra (không thể đọc bất kỳ file nào khác trên Drive của bạn).
          </p>
          <ol class="guide-steps">
            <li>Mở <strong>script.google.com</strong> → <strong>Dự án mới</strong>.</li>
            <li>Vào <strong>Project Settings</strong> (biểu tượng bánh răng) → tick <strong>Show "appsscript.json" manifest file in editor</strong>.</li>
            <li>Mở file <code>appsscript.json</code>, dán đoạn cấu hình quyền bên dưới vào và lưu lại.</li>
            <li>Mở file <code>Code.gs</code>, dán đoạn mã xử lý bên dưới vào và đổi <code>DOI_MA_BI_MAT_CUA_BAN</code> thành mã riêng của bạn.</li>
            <li>Bấm <strong>Deploy → New deployment → Web app</strong> (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>), cấp quyền lần đầu rồi copy URL <code>/exec</code> dán vào ô phía trên.</li>
          </ol>
          <div class="code-block-wrap">
            <p class="code-block-label">1. File <code>appsscript.json</code> (khóa quyền tối thiểu)</p>
            <pre class="code-block"><code id="appsScriptManifest"></code></pre>
            <button type="button" class="btn btn-sm btn-copy-code" id="btnCopyManifest">Copy appsscript.json</button>
          </div>
          <div class="code-block-wrap">
            <p class="code-block-label">2. File <code>Code.gs</code> (chỉ đọc/ghi thư mục AmLichHomNay)</p>
            <pre class="code-block"><code id="appsScriptCode"></code></pre>
            <button type="button" class="btn btn-sm btn-copy-code" id="btnCopyScript">Copy Code.gs</button>
          </div>
        </details>
      </div>

      <div class="dialog-section" id="pwaInstallSection" hidden>
        <h3 class="dialog-section-title">Cài ứng dụng lên màn hình chính</h3>
        <div id="pwaInstallPromptRow" hidden>
          <p class="field-hint" style="margin: 0 0 8px;">Cài <strong>Âm Lịch Hôm Nay</strong> để mở trực tiếp như ứng dụng độc lập và xem lịch ngoại tuyến không cần mạng.</p>
          <button type="button" class="btn btn-primary btn-sm" id="btnModalInstallApp">${ICONS.download}<span>Cài ứng dụng</span></button>
        </div>
        <div id="pwaIosGuide" class="pwa-ios-guide" hidden>
          <p class="field-hint" style="margin: 0;">Để cài trên iPhone / iPad (Safari):</p>
          <ol class="guide-steps" style="margin: 6px 0 0;">
            <li>Bấm nút <strong>Chia sẻ</strong> (biểu tượng ô vuông có mũi tên lên) ở thanh dưới Safari.</li>
            <li>Cuộn xuống và chọn <strong>Thêm vào Màn hình chính</strong> (<em>Add to Home Screen</em>).</li>
          </ol>
        </div>
      </div>
    </div>
  </dialog>
`;

const el = {
  syncDot: document.getElementById('syncDot')!,
  syncText: document.getElementById('syncText')!,
  btnOpenFile: document.getElementById('btnOpenFile') as HTMLButtonElement,
  btnSaveFile: document.getElementById('btnSaveFile') as HTMLButtonElement,
  syncDivider: document.getElementById('syncDivider')!,
  btnMobileTopSync: document.getElementById('btnMobileTopSync') as HTMLButtonElement,
  mobileTopSyncDot: document.getElementById('mobileTopSyncDot')!,
  mobileTopSyncText: document.getElementById('mobileTopSyncText')!,
  calMonthTitle: document.getElementById('calMonthTitle')!,
  calLunarSubtitle: document.getElementById('calLunarSubtitle')!,
  calMonthSelect: document.getElementById('calMonthSelect') as HTMLSelectElement,
  calYearSelect: document.getElementById('calYearSelect') as HTMLSelectElement,
  calGrid: document.getElementById('calGrid')!,
  selectedSolar: document.getElementById('selectedSolar')!,
  selectedLunar: document.getElementById('selectedLunar')!,
  selectedGioNote: document.getElementById('selectedGioNote')!,
  addForm: document.getElementById('addForm') as HTMLFormElement,
  inputName: document.getElementById('inputName') as HTMLInputElement,
  inputDay: document.getElementById('inputDay') as HTMLSelectElement,
  inputMonth: document.getElementById('inputMonth') as HTMLSelectElement,
  memorialList: document.getElementById('memorialList')!,
  tabCountBadge: document.getElementById('tabCountBadge')!,
  exportYearLabel: document.getElementById('exportYearLabel')!,
  previewBody: document.getElementById('previewBody')!,
  previewCards: document.getElementById('previewCards')!,
  btnExportIcs: document.getElementById('btnExportIcs') as HTMLButtonElement,
  toast: document.getElementById('toast')!,
  desktopDriveBar: document.getElementById('desktopDriveBar')!,
  modalSyncStatus: document.getElementById('modalSyncStatus')!,
  modalActionAlert: document.getElementById('modalActionAlert') as HTMLElement,
  modalDriveActions: document.getElementById('modalDriveActions')!,
  driveModal: document.getElementById('driveModal') as HTMLDialogElement,
  driveConfigForm: document.getElementById('driveConfigForm') as HTMLFormElement,
  driveUrlInput: document.getElementById('driveUrlInput') as HTMLInputElement,
  driveTokenInput: document.getElementById('driveTokenInput') as HTMLInputElement,
  btnToggleToken: document.getElementById('btnToggleToken') as HTMLButtonElement,
  btnDisconnectDrive: document.getElementById('btnDisconnectDrive') as HTMLButtonElement,
  btnSaveDriveConfig: document.getElementById('btnSaveDriveConfig') as HTMLButtonElement,
  driveFormAlert: document.getElementById('driveFormAlert') as HTMLElement,
  dialogLiveStatus: document.getElementById('dialogLiveStatus') as HTMLElement,
  base64Input: document.getElementById('base64Input') as HTMLTextAreaElement,
  base64Alert: document.getElementById('base64Alert') as HTMLElement,
  btnCopyBase64: document.getElementById('btnCopyBase64') as HTMLButtonElement,
  btnImportBase64: document.getElementById('btnImportBase64') as HTMLButtonElement,
  appsScriptManifest: document.getElementById('appsScriptManifest')!,
  appsScriptCode: document.getElementById('appsScriptCode')!,
  btnInstallApp: document.getElementById('btnInstallApp') as HTMLButtonElement,
  pwaInstallSection: document.getElementById('pwaInstallSection') as HTMLElement,
  pwaInstallPromptRow: document.getElementById('pwaInstallPromptRow') as HTMLElement,
  btnModalInstallApp: document.getElementById('btnModalInstallApp') as HTMLButtonElement,
  pwaIosGuide: document.getElementById('pwaIosGuide') as HTMLElement
};

el.appsScriptManifest.textContent = GOOGLE_APPS_SCRIPT_MANIFEST;
el.appsScriptCode.textContent = GOOGLE_APPS_SCRIPT_TEMPLATE;

let toastTimer: number | undefined;
let toastRemainingMs = 0;
let toastStartedAt = 0;

function clearToastTimer(): void {
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
    toastTimer = undefined;
  }
}

function scheduleToastHide(durationMs: number): void {
  clearToastTimer();
  toastRemainingMs = durationMs;
  toastStartedAt = Date.now();
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('show', 'is-error');
    toastRemainingMs = 0;
  }, durationMs);
}

el.toast.addEventListener('mouseenter', () => {
  if (toastTimer !== undefined) {
    toastRemainingMs = Math.max(1000, toastRemainingMs - (Date.now() - toastStartedAt));
    clearToastTimer();
  }
});

el.toast.addEventListener('mouseleave', () => {
  if (el.toast.classList.contains('show') && toastRemainingMs > 0) {
    scheduleToastHide(toastRemainingMs);
  }
});

el.toast.addEventListener('focusin', () => {
  if (toastTimer !== undefined) {
    toastRemainingMs = Math.max(1000, toastRemainingMs - (Date.now() - toastStartedAt));
    clearToastTimer();
  }
});

el.toast.addEventListener('focusout', () => {
  if (el.toast.classList.contains('show') && toastRemainingMs > 0) {
    scheduleToastHide(toastRemainingMs);
  }
});

function showToast(msg: string, undoAction?: () => void, isError = false): void {
  el.toast.innerHTML = '';
  el.toast.classList.toggle('is-error', isError);
  el.toast.setAttribute('role', isError ? 'alert' : 'status');
  el.toast.setAttribute('aria-live', isError ? 'assertive' : 'polite');

  const textSpan = document.createElement('span');
  textSpan.textContent = msg;
  el.toast.appendChild(textSpan);

  if (undoAction) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'toast-undo';
    undoBtn.textContent = 'Hoàn tác';
    undoBtn.addEventListener('click', () => {
      clearToastTimer();
      toastRemainingMs = 0;
      el.toast.classList.remove('show', 'is-error');
      undoAction();
    });
    el.toast.appendChild(undoBtn);
  }

  el.toast.classList.add('show');
  const duration = undoAction ? 8000 : isError ? 5000 : 3000;
  scheduleToastHide(duration);
}

const copyButtonTimers = new WeakMap<HTMLButtonElement, number>();
function flashCopyButton(btn: HTMLButtonElement, liveMessage: string): void {
  if (!btn.dataset.origLabel) {
    btn.dataset.origLabel = btn.textContent ?? '';
  }
  btn.textContent = 'Đã copy ✓';
  btn.classList.add('is-copied');
  el.dialogLiveStatus.textContent = liveMessage;

  const prevTimer = copyButtonTimers.get(btn);
  if (prevTimer !== undefined) {
    window.clearTimeout(prevTimer);
  }
  const timer = window.setTimeout(() => {
    btn.textContent = btn.dataset.origLabel ?? '';
    btn.classList.remove('is-copied');
    copyButtonTimers.delete(btn);
  }, 2000);
  copyButtonTimers.set(btn, timer);
}

function populateDayMonthSelects(daySelect: HTMLSelectElement, monthSelect: HTMLSelectElement): void {
  for (let d = 1; d <= 30; d++) {
    const opt = document.createElement('option');
    opt.value = String(d);
    opt.textContent = `Ngày ${d}`;
    daySelect.appendChild(opt);
  }
  for (let m = 1; m <= 12; m++) {
    const opt = document.createElement('option');
    opt.value = String(m);
    opt.textContent = `Tháng ${m}`;
    monthSelect.appendChild(opt);
  }
}

function switchTab(tab: TabName): void {
  state.activeTab = tab;
  document.querySelectorAll<HTMLElement>('[data-tab-panel]').forEach((panel) => {
    panel.classList.toggle('tab-active', panel.dataset.tabPanel === tab);
  });
  document.querySelectorAll<HTMLElement>('[data-tab-target]').forEach((btn) => {
    const isActive = btn.dataset.tabTarget === tab;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

function persistAndMarkDirty(dirty: boolean): void {
  state.dirty = dirty;
  saveToLocalCache(state.memorials);
  saveSyncMeta({
    dirty: state.dirty,
    syncedTarget: state.syncedTarget,
    fileName: state.fileName
  });
  renderSyncStatus();
}

function renderSyncStatus(): void {
  const isLocalOnly = !state.dirty && state.syncedTarget === 'none';
  el.syncDot.classList.toggle('unsaved', state.dirty);
  el.syncDot.classList.toggle('local-only', isLocalOnly);
  el.mobileTopSyncDot.classList.toggle('unsaved', state.dirty);
  el.mobileTopSyncDot.classList.toggle('local-only', isLocalOnly);

  let statusLabel: string;
  if (state.dirty) {
    statusLabel = 'Có thay đổi chưa lưu';
  } else if (state.syncedTarget === 'drive') {
    statusLabel = 'Đã đồng bộ Google Drive';
  } else if (state.syncedTarget === 'file') {
    statusLabel = `Đã lưu vào ${state.fileName}`;
  } else {
    statusLabel = 'Lưu tạm trên trình duyệt';
  }

  const fullStatus =
    state.dirty && state.syncedTarget === 'file'
      ? `${state.fileName} • ${statusLabel}`
      : statusLabel;
  el.syncText.textContent = fullStatus;
  el.syncDot.parentElement?.setAttribute('aria-label', fullStatus);
  el.btnMobileTopSync.setAttribute('aria-label', `Đồng bộ — ${fullStatus}`);
  el.mobileTopSyncText.textContent = state.dirty ? 'Chưa lưu' : 'Đồng bộ';
  el.modalSyncStatus.textContent = fullStatus;
  renderDriveControls();
}

function renderDriveControls(): void {
  const hasDrive = Boolean(state.driveConfig);
  el.btnOpenFile.hidden = hasDrive;
  el.btnSaveFile.hidden = hasDrive;
  el.syncDivider.hidden = hasDrive;

  const isBusy = state.driveBusy !== 'idle';

  el.desktopDriveBar.innerHTML = '';
  el.modalDriveActions.innerHTML = '';
  el.modalDriveActions.hidden = !hasDrive;

  if (!hasDrive) {
    const setupBtn = document.createElement('button');
    setupBtn.type = 'button';
    setupBtn.className = 'btn btn-sm';
    setupBtn.innerHTML = `${ICONS.cloud}<span>Đồng bộ</span>`;
    setupBtn.title = 'Đồng bộ Google Drive & xuất/nhập Base64';
    setupBtn.addEventListener('click', () => openDriveModal());
    el.desktopDriveBar.appendChild(setupBtn);
    return;
  }

  const createPullBtn = () => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm';
    btn.disabled = isBusy;
    btn.innerHTML = `${ICONS.cloudDown}<span>${state.driveBusy === 'pull' ? 'Đang tải...' : 'Tải Drive'}</span>`;
    btn.addEventListener('click', () => void handleDrivePull());
    return btn;
  };

  const createPushBtn = () => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm';
    btn.disabled = isBusy;
    btn.innerHTML = `${ICONS.cloudUp}<span>${state.driveBusy === 'push' ? 'Đang lưu...' : 'Lưu Drive'}</span>`;
    btn.addEventListener('click', () => void handleDrivePush());
    return btn;
  };

  const gearBtn = document.createElement('button');
  gearBtn.type = 'button';
  gearBtn.className = 'btn btn-icon btn-sm';
  gearBtn.title = 'Cài đặt đồng bộ & sao lưu';
  gearBtn.setAttribute('aria-label', 'Cài đặt đồng bộ & sao lưu');
  gearBtn.innerHTML = ICONS.settings;
  gearBtn.disabled = isBusy;
  gearBtn.addEventListener('click', () => openDriveModal());

  el.desktopDriveBar.appendChild(createPullBtn());
  el.desktopDriveBar.appendChild(createPushBtn());
  el.desktopDriveBar.appendChild(gearBtn);

  el.modalDriveActions.appendChild(createPullBtn());
  el.modalDriveActions.appendChild(createPushBtn());
}

function setDialogAlert(
  target: HTMLElement,
  message: string | null,
  variant: 'error' | 'info' = 'error'
): void {
  if (!message) {
    target.textContent = '';
    target.hidden = true;
    target.classList.remove('is-error', 'is-info');
    return;
  }
  target.textContent = message;
  target.classList.remove('is-error', 'is-info');
  target.classList.add(variant === 'info' ? 'is-info' : 'is-error');
  target.hidden = false;
}

let lastModalOpener: HTMLElement | null = null;

function switchModalTab(tab: ModalTabName): void {
  el.driveModal.querySelectorAll<HTMLElement>('[data-modal-tab]').forEach((btn) => {
    const isActive = btn.dataset.modalTab === tab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  el.driveModal.querySelectorAll<HTMLElement>('[data-modal-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.modalPanel !== tab;
  });
}

function openDriveModal(opts?: {
  prefillUrl?: string;
  focusToken?: boolean;
  notice?: string;
  tab?: ModalTabName;
}): void {
  const effectiveUrl = opts?.prefillUrl ?? state.driveConfig?.scriptUrl ?? state.pendingDriveUrl ?? '';
  el.driveUrlInput.value = effectiveUrl;
  const keepExistingToken = Boolean(
    state.driveConfig && (!opts?.prefillUrl || opts.prefillUrl === state.driveConfig.scriptUrl)
  );
  el.driveTokenInput.value = keepExistingToken ? state.driveConfig!.token : '';
  el.driveTokenInput.type = 'password';
  el.btnToggleToken.textContent = 'Hiện';
  el.btnDisconnectDrive.style.display = state.driveConfig ? 'inline-flex' : 'none';
  setDialogAlert(el.modalActionAlert, null);
  setDialogAlert(el.driveFormAlert, opts?.notice ?? null, 'info');
  setDialogAlert(el.base64Alert, null);
  el.dialogLiveStatus.textContent = '';
  const initialTab: ModalTabName =
    opts?.tab ?? (opts?.prefillUrl || state.driveConfig ? 'drive' : 'file-transfer');
  switchModalTab(initialTab);
  if (!el.driveModal.open) {
    lastModalOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.driveModal.showModal();
  }
  if (opts?.focusToken) {
    el.driveTokenInput.focus();
  }
}

function getExportDriveUrl(): string | undefined {
  return state.driveConfig?.scriptUrl ?? state.pendingDriveUrl ?? undefined;
}

function confirmOverwriteIfNeeded(incomingCount: number, sourceDesc: string): boolean {
  if (state.memorials.length === 0) return true;
  const dirtyNote = state.dirty ? ' (có thay đổi chưa lưu ra file)' : '';
  return window.confirm(
    `Bạn đang có ${state.memorials.length} ngày giỗ${dirtyNote}.\n\nThay thế toàn bộ bằng ${incomingCount} ngày giỗ từ ${sourceDesc}?`
  );
}

function applyImportedData(parsed: ParsedMemorialFile, sourceLabel: string): boolean {
  if (!confirmOverwriteIfNeeded(parsed.events.length, sourceLabel)) {
    return false;
  }

  const prevMemorials = state.memorials.map((m) => ({ ...m }));
  const prevDirty = state.dirty;

  state.memorials = parsed.events;
  state.editingId = null;
  state.confirmDeleteId = null;
  persistAndMarkDirty(false);
  renderAll();

  const undoImport = () => {
    state.memorials = prevMemorials;
    state.editingId = null;
    state.confirmDeleteId = null;
    persistAndMarkDirty(prevDirty);
    renderAll();
    showToast('Đã hoàn tác về danh sách trước đó');
  };

  const importedUrl = parsed.driveScriptUrl;
  const needsTokenForImportedUrl = Boolean(
    importedUrl && (!state.driveConfig || state.driveConfig.scriptUrl !== importedUrl)
  );

  if (needsTokenForImportedUrl && importedUrl) {
    state.pendingDriveUrl = importedUrl;
    openDriveModal({
      prefillUrl: importedUrl,
      focusToken: true,
      notice:
        'Đã nhận URL Web App từ dữ liệu nhập. Hãy nhập Mã bí mật và bấm "Lưu cấu hình" để xác thực và kích hoạt đồng bộ.'
    });
    showToast(`${sourceLabel} (${parsed.events.length} ngày giỗ) — cần nhập mã bí mật Drive`);
    return true;
  }

  if (el.driveModal.open) {
    el.driveModal.close();
  }
  showToast(`${sourceLabel} (${parsed.events.length} ngày giỗ)`, undoImport);
  return true;
}

async function handleDrivePull(): Promise<void> {
  if (!state.driveConfig || state.driveBusy !== 'idle') return;
  state.driveBusy = 'pull';
  setDialogAlert(el.modalActionAlert, null);
  renderDriveControls();
  try {
    const res = await pullFromDrive(state.driveConfig);
    if (!res.exists) {
      const msg = 'Chưa có file ngay-gio.json trên Drive. Hãy bấm "Lưu Drive" để tạo mới.';
      if (el.driveModal.open) {
        setDialogAlert(el.modalActionAlert, msg, 'info');
      } else {
        showToast(msg);
      }
      return;
    }
    if (!confirmOverwriteIfNeeded(res.events.length, 'Google Drive')) {
      return;
    }
    const prevMemorials = state.memorials.map((m) => ({ ...m }));
    const prevDirty = state.dirty;
    state.memorials = res.events;
    state.editingId = null;
    state.confirmDeleteId = null;
    state.syncedTarget = 'drive';
    persistAndMarkDirty(false);
    renderAll();
    if (el.driveModal.open) {
      el.driveModal.close();
    }
    showToast(`Đã tải từ Drive (${res.events.length} ngày giỗ)`, () => {
      state.memorials = prevMemorials;
      state.editingId = null;
      state.confirmDeleteId = null;
      persistAndMarkDirty(prevDirty);
      renderAll();
      showToast('Đã hoàn tác về danh sách trước đó');
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể tải từ Google Drive.';
    if (el.driveModal.open) {
      setDialogAlert(el.modalActionAlert, msg, 'error');
    } else {
      showToast(msg, undefined, true);
    }
  } finally {
    state.driveBusy = 'idle';
    renderDriveControls();
  }
}

async function handleDrivePush(): Promise<void> {
  if (!state.driveConfig || state.driveBusy !== 'idle') return;
  state.driveBusy = 'push';
  setDialogAlert(el.modalActionAlert, null);
  renderDriveControls();
  try {
    const res = await pushToDrive(state.driveConfig, state.memorials);
    state.syncedTarget = 'drive';
    persistAndMarkDirty(false);
    if (el.driveModal.open) {
      el.driveModal.close();
    }
    showToast(`Đã lưu lên Google Drive (${res.fileName})`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể lưu lên Google Drive.';
    if (el.driveModal.open) {
      setDialogAlert(el.modalActionAlert, msg, 'error');
    } else {
      showToast(msg, undefined, true);
    }
  } finally {
    state.driveBusy = 'idle';
    renderDriveControls();
  }
}

function buildCalendarMemorialLookup(cells: CalendarCell[]): Map<string, ResolvedMemorial[]> {
  const lookup = new Map<string, ResolvedMemorial[]>();
  const years = new Set<number>(cells.map((c) => c.solar.year));
  for (const y of years) {
    for (const r of resolveMemorialsForYear(state.memorials, y)) {
      const key = `${r.solar.year}-${r.solar.month}-${r.solar.day}`;
      const list = lookup.get(key);
      if (list) {
        list.push(r);
      } else {
        lookup.set(key, [r]);
      }
    }
  }
  return lookup;
}

function shiftSolarDate(date: SolarDate, deltaDays: number): SolarDate {
  const d = new Date(date.year, date.month - 1, date.day + deltaDays);
  return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() };
}

function shiftSolarMonth(date: SolarDate, deltaMonths: number): SolarDate {
  const target = new Date(date.year, date.month - 1 + deltaMonths, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return {
    day: Math.min(date.day, maxDay),
    month: target.getMonth() + 1,
    year: target.getFullYear()
  };
}

function renderCalendar(focusSelected = false): void {
  const cells = getMonthCalendarGrid(state.viewYear, state.viewMonth, today);
  const memorialLookup = buildCalendarMemorialLookup(cells);
  el.calMonthTitle.textContent = `Tháng ${state.viewMonth} / ${state.viewYear}`;
  el.calLunarSubtitle.textContent = getMonthLunarSubtitle(cells);
  el.calMonthSelect.value = String(state.viewMonth);
  el.calYearSelect.value = String(state.viewYear);
  (document.getElementById('btnPrevMonth') as HTMLButtonElement).disabled =
    state.viewYear <= MIN_YEAR && state.viewMonth <= 1;
  (document.getElementById('btnNextMonth') as HTMLButtonElement).disabled =
    state.viewYear >= MAX_YEAR && state.viewMonth >= 12;
  el.calGrid.innerHTML = '';

  const hasSelectedInView = cells.some(
    (c) =>
      c.solar.year === state.selectedSolar.year &&
      c.solar.month === state.selectedSolar.month &&
      c.solar.day === state.selectedSolar.day
  );
  const hasTodayInView = cells.some((c) => c.isToday);
  let assignedTabStop = false;
  let selectedButton: HTMLButtonElement | null = null;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-cell';
    const isSelected =
      cell.solar.year === state.selectedSolar.year &&
      cell.solar.month === state.selectedSolar.month &&
      cell.solar.day === state.selectedSolar.day;
    if (!cell.isCurrentMonth) btn.classList.add('other-month');
    if (cell.isToday) {
      btn.classList.add('is-today');
      btn.setAttribute('aria-current', 'date');
    }
    if (cell.isSunday) btn.classList.add('is-sunday');
    if (isSelected) {
      btn.classList.add('is-selected');
      selectedButton = btn;
    }
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

    const isTabStop =
      isSelected ||
      (!hasSelectedInView &&
        !assignedTabStop &&
        (hasTodayInView ? cell.isToday : cell.isCurrentMonth));
    if (isTabStop) {
      btn.tabIndex = 0;
      assignedTabStop = true;
    } else {
      btn.tabIndex = -1;
    }

    const matches = memorialLookup.get(`${cell.solar.year}-${cell.solar.month}-${cell.solar.day}`) ?? [];
    const ariaParts = [
      `${cell.weekdayName} ${pad2(cell.solar.day)}/${pad2(cell.solar.month)}/${cell.solar.year}`,
      `Âm lịch ${pad2(cell.lunar.day)}/${pad2(cell.lunar.month)}${cell.lunar.isLeap ? ' nhuận' : ''}`
    ];
    if (cell.isToday) ariaParts.push('Hôm nay');
    if (matches.length > 0) {
      ariaParts.push(
        `Ngày giỗ: ${matches
          .map((r) =>
            r.adjustedFromDay30
              ? `${r.memorial.name} (30 ÂL quy đổi ngày 29 tháng thiếu)`
              : r.memorial.name
          )
          .join(', ')}`
      );
    }
    btn.setAttribute('aria-label', ariaParts.join(', '));

    const top = document.createElement('div');
    top.className = 'cal-cell-top';
    const solarSpan = document.createElement('span');
    solarSpan.className = 'solar-day';
    solarSpan.textContent = String(cell.solar.day);
    top.appendChild(solarSpan);

    if (cell.isToday) {
      const todaySpan = document.createElement('span');
      todaySpan.className = 'today-tag';
      todaySpan.textContent = 'Hôm nay';
      top.appendChild(todaySpan);
    }

    const bottom = document.createElement('div');
    bottom.className = 'cal-cell-bottom';

    const lunarSpan = document.createElement('span');
    lunarSpan.className = 'lunar-day';
    if (cell.lunar.day === 1 || cell.lunar.day === 15) {
      lunarSpan.classList.add('special');
    }
    lunarSpan.textContent = formatLunarDayCell(cell);
    bottom.appendChild(lunarSpan);

    if (matches.length > 0) {
      const pill = document.createElement('span');
      pill.className = 'gio-pill';
      pill.title = matches
        .map((r) =>
          r.adjustedFromDay30
            ? `${r.memorial.name} (Tháng thiếu → ${pad2(r.actualLunarDay)}/${pad2(r.memorial.lunarMonth)} ÂL)`
            : r.memorial.name
        )
        .join(', ');
      const dot = document.createElement('span');
      dot.className = 'gio-dot';
      pill.appendChild(dot);
      const label =
        matches.length > 1
          ? `${matches[0].memorial.name} (+${matches.length - 1})`
          : matches[0].memorial.name;
      pill.appendChild(document.createTextNode(label));
      bottom.appendChild(pill);

      const mobileDot = document.createElement('span');
      mobileDot.className = 'gio-mobile-dot has-gio';
      bottom.appendChild(mobileDot);
    }

    btn.appendChild(top);
    btn.appendChild(bottom);
    btn.addEventListener('click', () => {
      state.selectedSolar = { ...cell.solar };
      if (!cell.isCurrentMonth) {
        state.viewYear = cell.solar.year;
        state.viewMonth = cell.solar.month;
      }
      renderCalendar(true);
      renderSelectedBar();
    });

    const weekdayIndex = i % 7;
    btn.addEventListener('keydown', (e) => {
      let next: SolarDate | null = null;
      switch (e.key) {
        case 'ArrowLeft':
          next = shiftSolarDate(cell.solar, -1);
          break;
        case 'ArrowRight':
          next = shiftSolarDate(cell.solar, 1);
          break;
        case 'ArrowUp':
          next = shiftSolarDate(cell.solar, -7);
          break;
        case 'ArrowDown':
          next = shiftSolarDate(cell.solar, 7);
          break;
        case 'Home':
          next = shiftSolarDate(cell.solar, -weekdayIndex);
          break;
        case 'End':
          next = shiftSolarDate(cell.solar, 6 - weekdayIndex);
          break;
        case 'PageUp':
          next = shiftSolarMonth(cell.solar, -1);
          break;
        case 'PageDown':
          next = shiftSolarMonth(cell.solar, 1);
          break;
        default:
          return;
      }
      e.preventDefault();
      if (next.year < MIN_YEAR || next.year > MAX_YEAR) return;
      state.selectedSolar = next;
      state.viewYear = next.year;
      state.viewMonth = next.month;
      renderCalendar(true);
      renderSelectedBar();
    });

    el.calGrid.appendChild(btn);
  }

  if (focusSelected && selectedButton) {
    selectedButton.focus();
  }
}

function renderSelectedBar(): void {
  const s = state.selectedSolar;
  const lunar = solarToLunar(s.day, s.month, s.year);
  const weekday = getWeekdayName(s);
  const isSelectedToday =
    s.year === today.year && s.month === today.month && s.day === today.day;

  const leapNote = lunar.isLeap ? ' (Tháng nhuận)' : '';
  el.selectedLunar.textContent = `Âm lịch: ${pad2(lunar.day)}/${pad2(lunar.month)}/${lunar.year}${leapNote} — Năm ${getCanChiYear(lunar.year)}`;
  el.selectedLunar.classList.toggle('is-special', lunar.day === 1 || lunar.day === 15);

  el.selectedSolar.textContent = `${isSelectedToday ? 'Hôm nay • ' : ''}${weekday}, ${pad2(s.day)}/${pad2(s.month)}/${s.year}`;

  const matches = resolveMemorialsForYear(state.memorials, s.year).filter(
    (r) => r.solar.month === s.month && r.solar.day === s.day
  );

  if (matches.length > 0) {
    el.selectedGioNote.style.display = 'block';
    el.selectedGioNote.innerHTML = `${ICONS.flame} Ngày giỗ: `;
    el.selectedGioNote.appendChild(
      document.createTextNode(
        matches
          .map((r) =>
            r.adjustedFromDay30 ? `${r.memorial.name} (30 ÂL → 29 tháng thiếu)` : r.memorial.name
          )
          .join(', ')
      )
    );
  } else {
    el.selectedGioNote.style.display = 'none';
  }
}

type MemorialFocusSpec =
  | { id: string; role: 'edit' | 'editBtn' | 'cancelDel' | 'delBtn' }
  | 'addInput'
  | null;

function getNextMemorialCountdown(
  event: MemorialEvent,
  refToday: SolarDate
): { days: number; solar: SolarDate } | null {
  const todayUtc = Date.UTC(refToday.year, refToday.month - 1, refToday.day);
  const candidates = [
    ...resolveMemorialsForYear([event], refToday.year),
    ...resolveMemorialsForYear([event], refToday.year + 1)
  ];
  let best: { days: number; solar: SolarDate } | null = null;
  for (const occ of candidates) {
    const occUtc = Date.UTC(occ.solar.year, occ.solar.month - 1, occ.solar.day);
    const days = Math.round((occUtc - todayUtc) / 86400000);
    if (days >= 0 && (!best || days < best.days)) {
      best = { days, solar: occ.solar };
    }
  }
  return best;
}

function renderMemorials(focusSpec: MemorialFocusSpec = null): void {
  el.memorialList.innerHTML = '';
  el.tabCountBadge.textContent = String(state.memorials.length);
  el.tabCountBadge.hidden = state.memorials.length === 0;

  if (state.memorials.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Chưa có ngày giỗ nào. Hãy thêm mới hoặc bấm "Đồng bộ" để mở file .json / nhập dữ liệu.';
    el.memorialList.appendChild(empty);
    if (focusSpec === 'addInput') {
      el.inputName.focus();
    }
    return;
  }

  const ordered = state.memorials
    .map((item, origIdx) => ({
      item,
      origIdx,
      next: getNextMemorialCountdown(item, today)
    }))
    .sort((a, b) => {
      const da = a.next ? a.next.days : Number.MAX_SAFE_INTEGER;
      const db = b.next ? b.next.days : Number.MAX_SAFE_INTEGER;
      return da !== db ? da - db : a.origIdx - b.origIdx;
    });

  let focusTarget: HTMLElement | null = null;

  for (let rowIdx = 0; rowIdx < ordered.length; rowIdx++) {
    const { item, next } = ordered[rowIdx];
    const li = document.createElement('li');
    li.className = 'memorial-item';

    if (state.editingId === item.id) {
      li.classList.add('editing');

      const editRow = document.createElement('div');
      editRow.className = 'edit-row';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'input edit-name';
      nameInput.setAttribute('aria-label', 'Tên ngày giỗ');
      nameInput.value = item.name;
      nameInput.maxLength = 120;

      const daySelect = document.createElement('select');
      daySelect.className = 'select';
      daySelect.setAttribute('aria-label', 'Ngày âm lịch');

      const monthSelect = document.createElement('select');
      monthSelect.className = 'select';
      monthSelect.setAttribute('aria-label', 'Tháng âm lịch');

      populateDayMonthSelects(daySelect, monthSelect);
      daySelect.value = String(item.lunarDay);
      monthSelect.value = String(item.lunarMonth);

      editRow.appendChild(nameInput);
      editRow.appendChild(daySelect);
      editRow.appendChild(monthSelect);

      const editActions = document.createElement('div');
      editActions.className = 'edit-actions';

      const cancelEdit = () => {
        const restoredId = item.id;
        state.editingId = null;
        renderMemorials({ id: restoredId, role: 'editBtn' });
      };

      const commitEdit = () => {
        const nextName = nameInput.value.trim();
        if (!nextName) {
          showToast('Vui lòng nhập tên ngày giỗ', undefined, true);
          nameInput.focus();
          return;
        }
        const restoredId = item.id;
        item.name = nextName;
        item.lunarDay = Number(daySelect.value);
        item.lunarMonth = Number(monthSelect.value);
        state.editingId = null;
        persistAndMarkDirty(true);
        renderAll();
        renderMemorials({ id: restoredId, role: 'editBtn' });
        showToast(`Đã cập nhật "${nextName}"`);
      };

      const onEditKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitEdit();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelEdit();
        }
      };

      nameInput.addEventListener('keydown', onEditKeyDown);
      daySelect.addEventListener('keydown', onEditKeyDown);
      monthSelect.addEventListener('keydown', onEditKeyDown);

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-sm';
      cancelBtn.textContent = 'Hủy';
      cancelBtn.addEventListener('click', cancelEdit);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary btn-sm';
      saveBtn.textContent = 'Lưu';
      saveBtn.addEventListener('click', commitEdit);

      editActions.appendChild(cancelBtn);
      editActions.appendChild(saveBtn);
      li.appendChild(editRow);
      li.appendChild(editActions);
      el.memorialList.appendChild(li);

      if (focusSpec && typeof focusSpec === 'object' && focusSpec.id === item.id && focusSpec.role === 'edit') {
        focusTarget = nameInput;
      }
      continue;
    }

    const main = document.createElement('div');
    main.className = 'memorial-main';

    const badge = document.createElement('span');
    badge.className = 'lunar-badge';
    badge.textContent = `${pad2(item.lunarDay)}/${pad2(item.lunarMonth)} ÂL`;

    const textWrap = document.createElement('div');
    textWrap.className = 'memorial-text';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'memorial-name';
    nameSpan.textContent = item.name;
    nameSpan.title = item.name;
    textWrap.appendChild(nameSpan);

    if (next) {
      const countdown = document.createElement('span');
      countdown.className = 'memorial-countdown';
      if (next.days === 0) {
        countdown.classList.add('is-soon');
        countdown.textContent = `Hôm nay (${pad2(next.solar.day)}/${pad2(next.solar.month)})`;
      } else if (next.days === 1) {
        countdown.classList.add('is-soon');
        countdown.textContent = `Ngày mai (${pad2(next.solar.day)}/${pad2(next.solar.month)})`;
      } else {
        if (next.days <= 7) countdown.classList.add('is-soon');
        countdown.textContent = `Còn ${next.days} ngày (${pad2(next.solar.day)}/${pad2(next.solar.month)})`;
      }
      textWrap.appendChild(countdown);

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'memorial-jump-btn';
      jumpBtn.title = `Xem ${item.name} trên lịch (${pad2(next.solar.day)}/${pad2(next.solar.month)}/${next.solar.year})`;
      jumpBtn.appendChild(badge);
      jumpBtn.appendChild(textWrap);
      jumpBtn.addEventListener('click', () => {
        if (next.solar.year < MIN_YEAR || next.solar.year > MAX_YEAR) return;
        state.selectedSolar = { ...next.solar };
        state.viewYear = next.solar.year;
        state.viewMonth = next.solar.month;
        renderCalendar(true);
        renderSelectedBar();
        if (isMobileViewport()) {
          switchTab('calendar');
        }
      });
      main.appendChild(jumpBtn);
    } else {
      main.appendChild(badge);
      main.appendChild(textWrap);
    }

    const actions = document.createElement('div');
    actions.className = 'memorial-actions';

    if (state.confirmDeleteId === item.id) {
      li.classList.add('confirming-delete');
      const cancelDelete = () => {
        state.confirmDeleteId = null;
        renderMemorials({ id: item.id, role: 'delBtn' });
      };

      const cancelDelBtn = document.createElement('button');
      cancelDelBtn.type = 'button';
      cancelDelBtn.className = 'btn btn-sm';
      cancelDelBtn.textContent = 'Hủy';
      cancelDelBtn.addEventListener('click', cancelDelete);

      const confirmDelBtn = document.createElement('button');
      confirmDelBtn.type = 'button';
      confirmDelBtn.className = 'btn btn-primary btn-sm';
      confirmDelBtn.setAttribute('aria-label', `Xác nhận xóa ${item.name}`);
      confirmDelBtn.textContent = 'Xóa';
      confirmDelBtn.addEventListener('click', () => {
        const idx = state.memorials.findIndex((m) => m.id === item.id);
        if (idx < 0) return;
        const removed = state.memorials[idx];
        const nextRow = ordered[rowIdx + 1] ?? ordered[rowIdx - 1];
        const nextFocus: MemorialFocusSpec = nextRow
          ? { id: nextRow.item.id, role: 'editBtn' }
          : 'addInput';
        state.memorials = state.memorials.filter((m) => m.id !== item.id);
        state.confirmDeleteId = null;
        if (state.editingId === item.id) {
          state.editingId = null;
        }
        persistAndMarkDirty(true);
        renderAll();
        renderMemorials(nextFocus);
        showToast(`Đã xóa "${removed.name}"`, () => {
          state.memorials.splice(Math.min(idx, state.memorials.length), 0, removed);
          persistAndMarkDirty(true);
          renderAll();
        });
      });

      const onDelKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cancelDelete();
        }
      };
      cancelDelBtn.addEventListener('keydown', onDelKeyDown);
      confirmDelBtn.addEventListener('keydown', onDelKeyDown);

      if (focusSpec && typeof focusSpec === 'object' && focusSpec.id === item.id && focusSpec.role === 'cancelDel') {
        focusTarget = cancelDelBtn;
      }

      actions.appendChild(cancelDelBtn);
      actions.appendChild(confirmDelBtn);
      li.appendChild(main);
      li.appendChild(actions);
      el.memorialList.appendChild(li);
      continue;
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-icon btn-sm';
    editBtn.title = 'Sửa';
    editBtn.setAttribute('aria-label', `Sửa ${item.name}`);
    editBtn.innerHTML = ICONS.edit;
    editBtn.addEventListener('click', () => {
      state.confirmDeleteId = null;
      state.editingId = item.id;
      renderMemorials({ id: item.id, role: 'edit' });
    });

    if (focusSpec && typeof focusSpec === 'object' && focusSpec.id === item.id && focusSpec.role === 'editBtn') {
      focusTarget = editBtn;
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-icon btn-sm danger';
    delBtn.title = 'Xóa';
    delBtn.setAttribute('aria-label', `Xóa ${item.name}`);
    delBtn.innerHTML = ICONS.trash;
    delBtn.addEventListener('click', () => {
      state.editingId = null;
      state.confirmDeleteId = item.id;
      renderMemorials({ id: item.id, role: 'cancelDel' });
    });

    if (focusSpec && typeof focusSpec === 'object' && focusSpec.id === item.id && focusSpec.role === 'delBtn') {
      focusTarget = delBtn;
    }

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    li.appendChild(main);
    li.appendChild(actions);
    el.memorialList.appendChild(li);
  }

  if (focusTarget) {
    focusTarget.focus();
  }
}

function renderExportPreview(): void {
  el.exportYearLabel.textContent = `Năm ${state.exportYear}`;
  (document.getElementById('btnPrevYear') as HTMLButtonElement).disabled = state.exportYear <= MIN_YEAR;
  (document.getElementById('btnNextYear') as HTMLButtonElement).disabled = state.exportYear >= MAX_YEAR;
  el.previewBody.innerHTML = '';
  el.previewCards.innerHTML = '';

  const resolved = resolveMemorialsForYear(state.memorials, state.exportYear);
  el.btnExportIcs.textContent = `Tải file ngay-gio-${state.exportYear}.ics`;
  el.btnExportIcs.disabled = resolved.length === 0;

  if (resolved.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 3;
    td.style.color = 'var(--text-muted)';
    td.style.textAlign = 'center';
    td.textContent = 'Thêm ngày giỗ ở danh sách để xem trước lịch dương.';
    tr.appendChild(td);
    el.previewBody.appendChild(tr);

    const emptyCard = document.createElement('div');
    emptyCard.className = 'empty-state';
    emptyCard.textContent = 'Chưa có ngày giỗ nào để xuất file .ics.';
    el.previewCards.appendChild(emptyCard);
    return;
  }

  for (const item of resolved) {
    const lunarText = `${pad2(item.memorial.lunarDay)}/${pad2(item.memorial.lunarMonth)} ÂL`;
    const solarText = `${pad2(item.solar.day)}/${pad2(item.solar.month)}/${item.solar.year} (${getShortWeekday(item.solar)})`;

    const badges: string[] = [];
    if (item.adjustedFromDay30) {
      badges.push(`Tháng thiếu → ${pad2(item.actualLunarDay)}/${pad2(item.memorial.lunarMonth)} ÂL`);
    }
    if (item.lunarYear !== state.exportYear) {
      badges.push(`Năm ${getCanChiYear(item.lunarYear)}`);
    }

    // Desktop table row
    const tr = document.createElement('tr');
    const tdName = document.createElement('td');
    tdName.textContent = item.memorial.name;
    const tdLunar = document.createElement('td');
    tdLunar.textContent = lunarText;
    const tdSolar = document.createElement('td');
    const solarDiv = document.createElement('div');
    solarDiv.textContent = solarText;
    tdSolar.appendChild(solarDiv);
    for (const b of badges) {
      const span = document.createElement('span');
      span.className = 'edge-badge';
      span.textContent = b;
      tdSolar.appendChild(span);
    }
    tr.appendChild(tdName);
    tr.appendChild(tdLunar);
    tr.appendChild(tdSolar);
    el.previewBody.appendChild(tr);

    // Mobile card
    const card = document.createElement('div');
    card.className = 'preview-card-item';

    const top = document.createElement('div');
    top.className = 'preview-card-top';
    const cardName = document.createElement('span');
    cardName.className = 'preview-card-name';
    cardName.textContent = item.memorial.name;
    const cardBadge = document.createElement('span');
    cardBadge.className = 'lunar-badge';
    cardBadge.textContent = lunarText;
    top.appendChild(cardName);
    top.appendChild(cardBadge);

    const cardSolar = document.createElement('div');
    cardSolar.className = 'preview-card-solar';
    cardSolar.textContent = `Dương lịch: ${solarText}`;

    card.appendChild(top);
    card.appendChild(cardSolar);
    if (badges.length > 0) {
      const badgeWrap = document.createElement('div');
      for (const b of badges) {
        const span = document.createElement('span');
        span.className = 'edge-badge';
        span.textContent = b;
        badgeWrap.appendChild(span);
      }
      card.appendChild(badgeWrap);
    }
    el.previewCards.appendChild(card);
  }
}

function renderAll(): void {
  renderSyncStatus();
  renderCalendar();
  renderSelectedBar();
  renderMemorials();
  renderExportPreview();
}

// Navigation & Events
document.getElementById('btnPrevMonth')!.addEventListener('click', () => {
  if (state.viewYear <= MIN_YEAR && state.viewMonth <= 1) return;
  if (state.viewMonth === 1) {
    state.viewMonth = 12;
    state.viewYear -= 1;
  } else {
    state.viewMonth -= 1;
  }
  renderCalendar();
});

document.getElementById('btnNextMonth')!.addEventListener('click', () => {
  if (state.viewYear >= MAX_YEAR && state.viewMonth >= 12) return;
  if (state.viewMonth === 12) {
    state.viewMonth = 1;
    state.viewYear += 1;
  } else {
    state.viewMonth += 1;
  }
  renderCalendar();
});

document.getElementById('btnToday')!.addEventListener('click', () => {
  state.viewYear = today.year;
  state.viewMonth = today.month;
  state.selectedSolar = { ...today };
  renderCalendar();
  renderSelectedBar();
});

document.getElementById('btnQuickAdd')!.addEventListener('click', () => {
  const lunar = solarToLunar(
    state.selectedSolar.day,
    state.selectedSolar.month,
    state.selectedSolar.year
  );
  el.inputDay.value = String(lunar.day);
  el.inputMonth.value = String(lunar.month);
  if (isMobileViewport()) {
    switchTab('memorials');
  }
  el.inputName.focus();
  if (lunar.isLeap) {
    showToast(`Đã điền sẵn ${pad2(lunar.day)}/${pad2(lunar.month)} ÂL (ngày giỗ lưu vào tháng thường, không tính tháng nhuận)`);
  } else {
    showToast(`Đã điền sẵn ${pad2(lunar.day)}/${pad2(lunar.month)} ÂL`);
  }
});

el.addForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = el.inputName.value.trim();
  if (!name) return;
  state.memorials.push({
    id: createMemorialId(),
    name,
    lunarDay: Number(el.inputDay.value),
    lunarMonth: Number(el.inputMonth.value)
  });
  el.inputName.value = '';
  persistAndMarkDirty(true);
  renderAll();
  showToast(`Đã thêm "${name}"`);
});

async function handleOpenFile(): Promise<void> {
  setDialogAlert(el.modalActionAlert, null);
  try {
    const res = await openLocalFile();
    if (!res) return;
    state.fileName = res.fileName;
    state.fileHandle = res.handle;
    const applied = applyImportedData(
      { events: res.events, driveScriptUrl: res.driveScriptUrl },
      `File ${res.fileName}`
    );
    if (!applied) return;
    state.syncedTarget = 'file';
    persistAndMarkDirty(false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể đọc file đã chọn.';
    if (el.driveModal.open) {
      setDialogAlert(el.modalActionAlert, msg, 'error');
    } else {
      showToast(msg, undefined, true);
    }
  }
}

async function handleSaveFile(): Promise<void> {
  setDialogAlert(el.modalActionAlert, null);
  try {
    const res = await saveLocalFile(state.memorials, state.fileHandle, {
      driveScriptUrl: getExportDriveUrl()
    });
    if (!res) return;
    state.fileName = res.fileName;
    state.fileHandle = res.handle;
    state.syncedTarget = 'file';
    persistAndMarkDirty(false);
    if (el.driveModal.open) {
      el.driveModal.close();
    }
    showToast(
      res.savedViaPicker
        ? `Đã lưu trực tiếp vào ${res.fileName}`
        : `Đã tải xuống ${res.fileName}`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể lưu file.';
    if (el.driveModal.open) {
      setDialogAlert(el.modalActionAlert, msg, 'error');
    } else {
      showToast(msg, undefined, true);
    }
  }
}

document.getElementById('btnOpenFile')!.addEventListener('click', () => void handleOpenFile());
document.getElementById('btnSaveFile')!.addEventListener('click', () => void handleSaveFile());
document.getElementById('btnModalOpenFile')!.addEventListener('click', () => void handleOpenFile());
document.getElementById('btnModalSaveFile')!.addEventListener('click', () => void handleSaveFile());
document.getElementById('btnMobileTopSync')!.addEventListener('click', () => openDriveModal());

el.calMonthSelect.addEventListener('change', () => {
  state.viewMonth = Number(el.calMonthSelect.value);
  renderCalendar();
});

el.calYearSelect.addEventListener('change', () => {
  state.viewYear = Number(el.calYearSelect.value);
  renderCalendar();
});

document.getElementById('btnPrevYear')!.addEventListener('click', () => {
  if (state.exportYear <= MIN_YEAR) return;
  state.exportYear -= 1;
  renderExportPreview();
});

document.getElementById('btnNextYear')!.addEventListener('click', () => {
  if (state.exportYear >= MAX_YEAR) return;
  state.exportYear += 1;
  renderExportPreview();
});

el.btnExportIcs.addEventListener('click', () => {
  const resolved = resolveMemorialsForYear(state.memorials, state.exportYear);
  if (resolved.length === 0) return;
  const ics = generateIcs(resolved, state.exportYear);
  const filename = `ngay-gio-${state.exportYear}.ics`;
  downloadTextFile(filename, ics, 'text/calendar;charset=utf-8');
  showToast(`Đã tải ${filename} (${resolved.length} sự kiện)`);
});

document.querySelectorAll<HTMLElement>('[data-tab-target]').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    const target = tabBtn.dataset.tabTarget as TabName | undefined;
    if (target) switchTab(target);
  });
});

// Drive Config Modal listeners
document.getElementById('btnCloseDriveModal')!.addEventListener('click', () => el.driveModal.close());

el.driveModal.querySelectorAll<HTMLElement>('[data-modal-tab]').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    const tab = tabBtn.dataset.modalTab as ModalTabName | undefined;
    if (tab) switchModalTab(tab);
  });
});

el.driveModal.addEventListener('click', (e) => {
  if (e.target === el.driveModal) {
    el.driveModal.close();
  }
});

el.driveModal.addEventListener('close', () => {
  if (lastModalOpener && lastModalOpener.isConnected) {
    lastModalOpener.focus();
  }
  lastModalOpener = null;
});

el.btnToggleToken.addEventListener('click', () => {
  const show = el.driveTokenInput.type === 'password';
  el.driveTokenInput.type = show ? 'text' : 'password';
  el.btnToggleToken.textContent = show ? 'Ẩn' : 'Hiện';
});

el.btnDisconnectDrive.addEventListener('click', () => {
  const prevConfig = state.driveConfig ? { ...state.driveConfig } : null;
  const prevPending = state.pendingDriveUrl;
  clearDriveSyncConfig();
  state.driveConfig = null;
  state.pendingDriveUrl = null;
  renderDriveControls();
  el.driveModal.close();
  showToast(
    'Đã ngắt kết nối Google Drive',
    prevConfig
      ? () => {
          saveDriveSyncConfig(prevConfig);
          state.driveConfig = prevConfig;
          state.pendingDriveUrl = prevPending;
          renderDriveControls();
          showToast('Đã khôi phục kết nối Google Drive');
        }
      : undefined
  );
});

el.driveConfigForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = el.driveUrlInput.value.trim();
  const token = el.driveTokenInput.value.trim();
  const errMsg = validateDriveSyncConfig(url, token);
  if (errMsg) {
    setDialogAlert(el.driveFormAlert, errMsg, 'error');
    return;
  }

  const config: DriveSyncConfig = { scriptUrl: url, token };
  el.btnSaveDriveConfig.disabled = true;
  el.btnSaveDriveConfig.textContent = 'Đang kiểm tra...';
  setDialogAlert(el.driveFormAlert, null);

  try {
    await verifyDriveSyncConfig(config);
    saveDriveSyncConfig(config);
    state.driveConfig = config;
    state.pendingDriveUrl = null;
    renderDriveControls();
    el.driveModal.close();
    showToast('Đã xác thực và lưu cấu hình Google Drive');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể xác thực cấu hình Google Drive.';
    setDialogAlert(el.driveFormAlert, msg, 'error');
  } finally {
    el.btnSaveDriveConfig.disabled = false;
    el.btnSaveDriveConfig.textContent = 'Lưu cấu hình';
  }
});

el.btnCopyBase64.addEventListener('click', async () => {
  const b64 = encodeMemorialsToBase64(state.memorials, {
    driveScriptUrl: getExportDriveUrl()
  });
  setDialogAlert(el.base64Alert, null);
  try {
    await navigator.clipboard.writeText(b64);
    flashCopyButton(el.btnCopyBase64, 'Đã copy mã Base64 vào bộ nhớ tạm.');
  } catch {
    el.base64Input.value = b64;
    el.base64Input.focus();
    el.base64Input.select();
    setDialogAlert(
      el.base64Alert,
      'Không thể tự động copy — mã đã được điền sẵn vào ô bên trên để bạn copy thủ công.',
      'info'
    );
  }
});

el.btnImportBase64.addEventListener('click', () => {
  setDialogAlert(el.base64Alert, null);
  try {
    const parsed = decodeMemorialsFromBase64(el.base64Input.value);
    const applied = applyImportedData(parsed, 'mã Base64');
    if (applied) {
      el.base64Input.value = '';
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể đọc mã Base64.';
    setDialogAlert(el.base64Alert, msg, 'error');
  }
});

function selectCodeElement(codeEl: HTMLElement): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(codeEl);
  sel.removeAllRanges();
  sel.addRange(range);
}

const btnCopyManifest = document.getElementById('btnCopyManifest') as HTMLButtonElement;
btnCopyManifest.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_MANIFEST);
    flashCopyButton(btnCopyManifest, 'Đã copy nội dung appsscript.json.');
  } catch {
    selectCodeElement(el.appsScriptManifest);
    el.dialogLiveStatus.textContent = 'Đã chọn đoạn appsscript.json, hãy nhấn Ctrl+C để copy.';
    btnCopyManifest.textContent = 'Đã chọn — nhấn Ctrl+C';
    window.setTimeout(() => {
      btnCopyManifest.textContent = 'Copy appsscript.json';
    }, 3000);
  }
});

const btnCopyScript = document.getElementById('btnCopyScript') as HTMLButtonElement;
btnCopyScript.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
    flashCopyButton(btnCopyScript, 'Đã copy mã Code.gs.');
  } catch {
    selectCodeElement(el.appsScriptCode);
    el.dialogLiveStatus.textContent = 'Đã chọn đoạn Code.gs, hãy nhấn Ctrl+C để copy.';
    btnCopyScript.textContent = 'Đã chọn — nhấn Ctrl+C';
    window.setTimeout(() => {
      btnCopyScript.textContent = 'Copy Code.gs';
    }, 3000);
  }
});

function renderPwaInstallUI(mode: InstallMode): void {
  el.btnInstallApp.hidden = mode !== 'prompt';
  el.pwaInstallSection.hidden = mode === 'installed' || mode === 'unsupported';
  el.pwaInstallPromptRow.hidden = mode !== 'prompt';
  el.pwaIosGuide.hidden = mode !== 'ios-manual';
}

const pwaController = createPwaController(renderPwaInstallUI);
renderPwaInstallUI(pwaController.getMode());

async function triggerPwaInstall(): Promise<void> {
  const outcome = await pwaController.promptInstall();
  if (outcome === 'accepted') {
    if (el.driveModal.open) {
      el.driveModal.close();
    }
    showToast('Đã cài Âm Lịch Hôm Nay lên thiết bị');
  }
}

el.btnInstallApp.addEventListener('click', () => void triggerPwaInstall());
el.btnModalInstallApp.addEventListener('click', () => void triggerPwaInstall());

// Populate calendar month/year quick jump selects
for (let m = 1; m <= 12; m++) {
  const opt = document.createElement('option');
  opt.value = String(m);
  opt.textContent = `Tháng ${m}`;
  el.calMonthSelect.appendChild(opt);
}
for (let y = 1900; y <= 2100; y++) {
  const opt = document.createElement('option');
  opt.value = String(y);
  opt.textContent = String(y);
  el.calYearSelect.appendChild(opt);
}

// Refresh `today` if tab stays open across midnight
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const freshToday = getSystemToday();
  if (
    freshToday.year !== today.year ||
    freshToday.month !== today.month ||
    freshToday.day !== today.day
  ) {
    today = freshToday;
    renderAll();
  }
});

// Initialize form defaults with today's lunar date
populateDayMonthSelects(el.inputDay, el.inputMonth);
const todayLunar = solarToLunar(today.day, today.month, today.year);
el.inputDay.value = String(todayLunar.day);
el.inputMonth.value = String(todayLunar.month);

renderAll();
