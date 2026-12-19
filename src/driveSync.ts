import { DEFAULT_FILE_NAME, parseMemorialFile } from './storage';
import type { MemorialEvent } from './types';

const DRIVE_CONFIG_KEY = 'alhomnay.driveSync.v1';

export interface DriveSyncConfig {
  scriptUrl: string;
  token: string;
}

interface DriveApiResponse {
  ok?: boolean;
  exists?: boolean;
  data?: unknown;
  fileName?: string;
  error?: string;
}

export const GOOGLE_APPS_SCRIPT_MANIFEST = `{
  "timeZone": "Asia/Ho_Chi_Minh",
  "dependencies": {
    "enabledAdvancedServices": [
      {
        "userSymbol": "Drive",
        "version": "v3",
        "serviceId": "drive"
      }
    ]
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/drive.file",
    "https://www.googleapis.com/auth/script.external_request"
  ],
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE_ANONYMOUS"
  }
}`;

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `const FOLDER_NAME = 'AmLichHomNay';
const FILE_NAME = '${DEFAULT_FILE_NAME}';
const SECRET_TOKEN = 'DOI_MA_BI_MAT_CUA_BAN'; // Đặt mã bí mật của riêng bạn

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function driveFetch(url, options) {
  const opts = Object.assign({ muteHttpExceptions: true }, options || {});
  opts.headers = Object.assign(
    { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    opts.headers || {}
  );
  const res = UrlFetchApp.fetch(url, opts);
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Drive API HTTP ' + code + ': ' + text);
  }
  return text;
}

function findFolderId() {
  const q = "name='" + FOLDER_NAME + "' and mimeType='application/vnd.google-apps.folder' and trashed=false";
  const url = 'https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(q);
  const data = JSON.parse(driveFetch(url));
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

function getOrCreateFolderId() {
  const existing = findFolderId();
  if (existing) return existing;
  const text = driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'post',
    contentType: 'application/json; charset=UTF-8',
    payload: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  return JSON.parse(text).id;
}

function findFileId(folderId) {
  const q = "name='" + FILE_NAME + "' and '" + folderId + "' in parents and trashed=false";
  const url = 'https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(q);
  const data = JSON.parse(driveFetch(url));
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

function doGet(e) {
  try {
    const token = (e && e.parameter && e.parameter.token) || '';
    if (token !== SECRET_TOKEN) {
      return jsonOut({ ok: false, error: 'Sai mã bí mật.' });
    }
    const folderId = findFolderId();
    if (!folderId) {
      return jsonOut({ ok: true, exists: false, data: null });
    }
    const fileId = findFileId(folderId);
    if (!fileId) {
      return jsonOut({ ok: true, exists: false, data: null });
    }
    const content = driveFetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media');
    return jsonOut({ ok: true, exists: true, data: JSON.parse(content) });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.token !== SECRET_TOKEN) {
      return jsonOut({ ok: false, error: 'Sai mã bí mật.' });
    }
    const text = JSON.stringify(body.data, null, 2) + '\\n';
    const folderId = getOrCreateFolderId();
    const fileId = findFileId(folderId);

    if (fileId) {
      driveFetch('https://www.googleapis.com/upload/drive/v3/files/' + fileId + '?uploadType=media', {
        method: 'patch',
        contentType: 'application/json; charset=UTF-8',
        payload: text
      });
    } else {
      const boundary = 'alhomnay_boundary_' + Date.now();
      const metadata = JSON.stringify({ name: FILE_NAME, parents: [folderId] });
      const multipart =
        '--' + boundary + '\\r\\n' +
        'Content-Type: application/json; charset=UTF-8\\r\\n\\r\\n' +
        metadata + '\\r\\n' +
        '--' + boundary + '\\r\\n' +
        'Content-Type: application/json; charset=UTF-8\\r\\n\\r\\n' +
        text + '\\r\\n' +
        '--' + boundary + '--';

      driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'post',
        contentType: 'multipart/related; boundary=' + boundary,
        payload: multipart
      });
    }
    return jsonOut({ ok: true, fileName: FOLDER_NAME + '/' + FILE_NAME });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}`;

export function validateDriveSyncConfig(scriptUrl: string, token: string): string | null {
  const url = scriptUrl.trim();
  const secret = token.trim();
  if (!url) {
    return 'Vui lòng nhập URL Web App của Google Apps Script.';
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'URL Web App không hợp lệ.';
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'script.google.com' || !parsed.pathname.startsWith('/macros/s/')) {
    return 'URL phải có dạng https://script.google.com/macros/s/.../exec';
  }
  if (secret.length < 4) {
    return 'Mã bí mật phải có ít nhất 4 ký tự.';
  }
  return null;
}

export function loadDriveSyncConfig(): DriveSyncConfig | null {
  try {
    const raw = localStorage.getItem(DRIVE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DriveSyncConfig>;
    if (typeof parsed.scriptUrl !== 'string' || typeof parsed.token !== 'string') {
      return null;
    }
    if (validateDriveSyncConfig(parsed.scriptUrl, parsed.token) !== null) {
      return null;
    }
    return {
      scriptUrl: parsed.scriptUrl.trim(),
      token: parsed.token.trim()
    };
  } catch {
    return null;
  }
}

export function saveDriveSyncConfig(config: DriveSyncConfig): void {
  const normalized: DriveSyncConfig = {
    scriptUrl: config.scriptUrl.trim(),
    token: config.token.trim()
  };
  localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(normalized));
}

export function clearDriveSyncConfig(): void {
  try {
    localStorage.removeItem(DRIVE_CONFIG_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function pullFromDrive(
  config: DriveSyncConfig,
  fetchFn: typeof fetch = fetch
): Promise<{ events: MemorialEvent[]; exists: boolean }> {
  const sep = config.scriptUrl.includes('?') ? '&' : '?';
  const url = `${config.scriptUrl}${sep}token=${encodeURIComponent(config.token)}`;

  const res = await fetchFn(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Lỗi kết nối Google Drive (HTTP ${res.status}).`);
  }

  let json: DriveApiResponse;
  try {
    json = (await res.json()) as DriveApiResponse;
  } catch {
    throw new Error('Phản hồi từ Google Apps Script không hợp lệ (hãy kiểm tra quyền truy cập "Anyone").');
  }

  if (!json.ok) {
    throw new Error(json.error || 'Không thể đọc dữ liệu từ Google Drive.');
  }

  if (json.exists === false || json.data == null) {
    return { events: [], exists: false };
  }

  const events = parseMemorialFile(JSON.stringify(json.data));
  return { events, exists: true };
}

export async function verifyDriveSyncConfig(
  config: DriveSyncConfig,
  fetchFn: typeof fetch = fetch
): Promise<void> {
  const errMsg = validateDriveSyncConfig(config.scriptUrl, config.token);
  if (errMsg) {
    throw new Error(errMsg);
  }
  await pullFromDrive(
    {
      scriptUrl: config.scriptUrl.trim(),
      token: config.token.trim()
    },
    fetchFn
  );
}

export async function pushToDrive(
  config: DriveSyncConfig,
  events: MemorialEvent[],
  fetchFn: typeof fetch = fetch
): Promise<{ fileName: string }> {
  const payload = {
    token: config.token,
    data: {
      version: 1,
      events: events.map((e) => ({
        id: e.id,
        name: e.name,
        lunarDay: e.lunarDay,
        lunarMonth: e.lunarMonth
      }))
    }
  };

  // text/plain avoids CORS preflight (OPTIONS), which Google Apps Script does not support
  const res = await fetchFn(config.scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error(`Lỗi lưu lên Google Drive (HTTP ${res.status}).`);
  }

  let json: DriveApiResponse;
  try {
    json = (await res.json()) as DriveApiResponse;
  } catch {
    throw new Error('Phản hồi từ Google Apps Script không hợp lệ (hãy kiểm tra quyền truy cập "Anyone").');
  }

  if (!json.ok) {
    throw new Error(json.error || 'Không thể lưu dữ liệu lên Google Drive.');
  }

  return { fileName: json.fileName || DEFAULT_FILE_NAME };
}
