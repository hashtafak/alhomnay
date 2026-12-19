import type { MemorialEvent, StoredMemorialFile } from './types';

const LOCAL_CACHE_KEY = 'alhomnay.memorials.v1';
export const DEFAULT_FILE_NAME = 'ngay-gio.json';

interface FilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface WindowWithFS extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: FilePickerAcceptType[];
  }) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: FilePickerAcceptType[];
  }) => Promise<FileSystemFileHandle>;
}

export function createMemorialId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface SerializeMemorialOptions {
  driveScriptUrl?: string;
}

export interface ParsedMemorialFile {
  events: MemorialEvent[];
  driveScriptUrl?: string;
}

export function serializeMemorialFile(
  events: MemorialEvent[],
  options?: SerializeMemorialOptions
): string {
  const payload: StoredMemorialFile = {
    version: 1,
    events: events.map((e) => ({
      id: e.id,
      name: e.name,
      lunarDay: e.lunarDay,
      lunarMonth: e.lunarMonth
    }))
  };
  const trimmedUrl = options?.driveScriptUrl?.trim();
  if (trimmedUrl) {
    payload.driveScriptUrl = trimmedUrl;
  }
  return JSON.stringify(payload, null, 2) + '\n';
}

export function parseMemorialData(raw: string): ParsedMemorialFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('File không đúng định dạng JSON.');
  }

  let items: unknown;
  let driveScriptUrl: string | undefined;
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (
    parsed !== null &&
    typeof parsed === 'object' &&
    'events' in parsed &&
    Array.isArray((parsed as { events: unknown }).events)
  ) {
    items = (parsed as { events: unknown[] }).events;
    const rawUrl = (parsed as Record<string, unknown>).driveScriptUrl;
    if (typeof rawUrl === 'string' && rawUrl.trim()) {
      driveScriptUrl = rawUrl.trim();
    }
  } else {
    throw new Error('Cấu trúc file ngày giỗ không hợp lệ (thiếu danh sách events).');
  }

  const seenIds = new Set<string>();
  const result: MemorialEvent[] = [];

  for (let i = 0; i < (items as unknown[]).length; i++) {
    const entry = (items as unknown[])[i];
    if (entry === null || typeof entry !== 'object') {
      throw new Error(`Mục thứ ${i + 1} trong file không hợp lệ.`);
    }

    const rec = entry as Record<string, unknown>;
    const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
    if (!rawName) {
      throw new Error(`Mục thứ ${i + 1} bị thiếu tên ngày giỗ.`);
    }

    const lunarDay = rec.lunarDay;
    const lunarMonth = rec.lunarMonth;
    if (typeof lunarDay !== 'number' || !Number.isInteger(lunarDay) || lunarDay < 1 || lunarDay > 30) {
      throw new Error(`Ngày âm lịch không hợp lệ ở "${rawName}" (phải từ 1 đến 30).`);
    }
    if (typeof lunarMonth !== 'number' || !Number.isInteger(lunarMonth) || lunarMonth < 1 || lunarMonth > 12) {
      throw new Error(`Tháng âm lịch không hợp lệ ở "${rawName}" (phải từ 1 đến 12).`);
    }

    let id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : createMemorialId();
    while (seenIds.has(id)) {
      id = createMemorialId();
    }
    seenIds.add(id);

    result.push({
      id,
      name: rawName,
      lunarDay,
      lunarMonth
    });
  }

  return driveScriptUrl ? { events: result, driveScriptUrl } : { events: result };
}

export function parseMemorialFile(raw: string): MemorialEvent[] {
  return parseMemorialData(raw).events;
}

export function encodeMemorialsToBase64(
  events: MemorialEvent[],
  options?: SerializeMemorialOptions
): string {
  const json = serializeMemorialFile(events, options);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeMemorialsFromBase64(rawBase64: string): ParsedMemorialFile {
  const compact = rawBase64.replace(/\s+/g, '');
  if (!compact) {
    throw new Error('Vui lòng dán mã Base64.');
  }

  let normalized = compact.replace(/-/g, '+').replace(/_/g, '/');
  const rem = normalized.length % 4;
  if (rem === 1) {
    throw new Error('Mã Base64 không hợp lệ.');
  }
  if (rem > 1) {
    normalized += '='.repeat(4 - rem);
  }

  let decoded: string;
  try {
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Mã Base64 không hợp lệ.');
  }

  return parseMemorialData(decoded);
}

export function loadFromLocalCache(): MemorialEvent[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return null;
    return parseMemorialFile(raw);
  } catch {
    return null;
  }
}

export function saveToLocalCache(events: MemorialEvent[]): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, serializeMemorialFile(events));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as WindowWithFS;
  return typeof w.showOpenFilePicker === 'function' && typeof w.showSaveFilePicker === 'function';
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface OpenFileResult {
  events: MemorialEvent[];
  driveScriptUrl?: string;
  fileName: string;
  handle: FileSystemFileHandle | null;
}

export async function openLocalFile(): Promise<OpenFileResult | null> {
  const w = window as WindowWithFS;
  if (typeof w.showOpenFilePicker === 'function') {
    try {
      const [handle] = await w.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'File dữ liệu ngày giỗ (.json)',
            accept: { 'application/json': ['.json'] }
          }
        ]
      });
      if (!handle) return null;
      const file = await handle.getFile();
      const text = await file.text();
      const parsed = parseMemorialData(text);
      return {
        events: parsed.events,
        driveScriptUrl: parsed.driveScriptUrl,
        fileName: file.name,
        handle
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      throw err;
    }
  }

  return new Promise<OpenFileResult | null>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    input.addEventListener('change', async () => {
      settled = true;
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const text = await file.text();
        const parsed = parseMemorialData(text);
        resolve({
          events: parsed.events,
          driveScriptUrl: parsed.driveScriptUrl,
          fileName: file.name,
          handle: null
        });
      } catch (err) {
        reject(err);
      }
    });

    input.addEventListener('cancel', () => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(null);
      }
    });

    input.click();
  });
}

export interface SaveFileResult {
  fileName: string;
  handle: FileSystemFileHandle | null;
  savedViaPicker: boolean;
}

export async function saveLocalFile(
  events: MemorialEvent[],
  existingHandle: FileSystemFileHandle | null,
  options?: SerializeMemorialOptions
): Promise<SaveFileResult | null> {
  const json = serializeMemorialFile(events, options);
  const w = window as WindowWithFS;

  if (existingHandle) {
    try {
      const writable = await existingHandle.createWritable();
      await writable.write(json);
      await writable.close();
      return {
        fileName: existingHandle.name,
        handle: existingHandle,
        savedViaPicker: true
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      // Handle became stale or permission denied; fall through to save picker / download
    }
  }

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: DEFAULT_FILE_NAME,
        types: [
          {
            description: 'File dữ liệu ngày giỗ (.json)',
            accept: { 'application/json': ['.json'] }
          }
        ]
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      return {
        fileName: handle.name,
        handle,
        savedViaPicker: true
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      throw err;
    }
  }

  downloadTextFile(DEFAULT_FILE_NAME, json, 'application/json;charset=utf-8');
  return {
    fileName: DEFAULT_FILE_NAME,
    handle: null,
    savedViaPicker: false
  };
}
