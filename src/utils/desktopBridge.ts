import { ExportFormat, RecentPicture } from '../types/editor';

const RECENT_STORAGE_KEY = 'aprc_recent_pictures_v2';
const THEME_STORAGE_KEY = 'aprc_theme_mode_v1';
const MAX_RECENT = 7;

export function isElectronEnv(): boolean {
  return Boolean(typeof window !== 'undefined' && window.desktopBridge?.isElectron);
}

export function getSavedTheme(): 'light' | 'dark' {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function loadRecentPictures(): Promise<RecentPicture[]> {
  if (isElectronEnv() && window.desktopBridge) {
    try {
      return await window.desktopBridge.getRecentFiles();
    } catch {
      return [];
    }
  }
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function pushBrowserRecentPicture(entry: RecentPicture): RecentPicture[] {
  let existing: RecentPicture[] = [];
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    existing = [];
  }

  const filtered = existing.filter((item) => item.fileName !== entry.fileName);
  const safeEntry: RecentPicture = {
    fileName: entry.fileName,
    filePath: entry.filePath,
    dataUrl: entry.dataUrl && entry.dataUrl.length < 480_000 ? entry.dataUrl : undefined,
    updatedAt: entry.updatedAt || Date.now(),
  };

  const updated = [safeEntry, ...filtered].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    const slim = updated.map((u) => ({
      fileName: u.fileName,
      filePath: u.filePath,
      updatedAt: u.updatedAt,
    }));
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(slim));
    } catch {
      // Ignore
    }
  }
  return updated;
}

export function triggerBrowserDownload(hrefOrBlob: string | Blob, fileName: string): void {
  const link = document.createElement('a');
  let objectUrl: string | null = null;
  if (hrefOrBlob instanceof Blob) {
    objectUrl = URL.createObjectURL(hrefOrBlob);
    link.href = objectUrl;
  } else {
    link.href = hrefOrBlob;
  }
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (objectUrl) {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function openImageWithBridge(acceptPsd = true): Promise<{
  canceled: boolean;
  fileName?: string;
  filePath?: string;
  isPsd?: boolean;
  arrayBuffer?: ArrayBuffer;
  dataUrl?: string;
  recent?: RecentPicture[];
}> {
  if (isElectronEnv() && window.desktopBridge) {
    const res = await window.desktopBridge.openImage();
    if (res.canceled) return { canceled: true };
    if (res.isPsd && res.base64Data) {
      return {
        canceled: false,
        fileName: res.fileName,
        filePath: res.filePath,
        isPsd: true,
        arrayBuffer: base64ToArrayBuffer(res.base64Data),
        recent: res.recent,
      };
    }
    return res;
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptPsd
      ? '.psd,image/png,image/jpeg,image/webp,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.bmp'
      : 'image/png,image/jpeg,image/webp,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.bmp';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({ canceled: true });
        return;
      }
      const isPsd = file.name.toLowerCase().endsWith('.psd');
      const reader = new FileReader();
      reader.onload = () => {
        if (isPsd && reader.result instanceof ArrayBuffer) {
          const recent = pushBrowserRecentPicture({
            fileName: file.name,
            updatedAt: Date.now(),
          });
          resolve({
            canceled: false,
            fileName: file.name,
            isPsd: true,
            arrayBuffer: reader.result,
            recent,
          });
        } else if (typeof reader.result === 'string') {
          const recent = pushBrowserRecentPicture({
            fileName: file.name,
            dataUrl: reader.result,
            updatedAt: Date.now(),
          });
          resolve({
            canceled: false,
            fileName: file.name,
            isPsd: false,
            dataUrl: reader.result,
            recent,
          });
        } else {
          resolve({ canceled: true });
        }
      };
      reader.onerror = () => resolve({ canceled: true });
      if (isPsd) reader.readAsArrayBuffer(file);
      else reader.readAsDataURL(file);
    };
    input.click();
  });
}

export async function saveImageWithBridge(payload: {
  filePath?: string;
  suggestedName: string;
  dataUrl?: string;
  psdBytes?: Uint8Array;
  format: ExportFormat;
}): Promise<{
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  recent?: RecentPicture[];
}> {
  if (isElectronEnv() && window.desktopBridge) {
    return window.desktopBridge.saveImage({
      filePath: payload.filePath,
      suggestedName: payload.suggestedName,
      dataUrl: payload.dataUrl,
      base64Data: payload.psdBytes ? uint8ArrayToBase64(payload.psdBytes) : undefined,
      format: payload.format,
    });
  }

  const ext = payload.format === 'jpeg' ? 'jpg' : payload.format;
  const baseName = payload.suggestedName.replace(/\.[^/.]+$/, '');
  const downloadName = `${baseName}.${ext}`;

  if (payload.psdBytes) {
    const copy = new Uint8Array(payload.psdBytes);
    const blob = new Blob([copy.buffer], { type: 'application/octet-stream' });
    triggerBrowserDownload(blob, downloadName);
  } else if (payload.dataUrl) {
    triggerBrowserDownload(payload.dataUrl, downloadName);
  }

  const recent = pushBrowserRecentPicture({
    fileName: downloadName,
    dataUrl: payload.dataUrl,
    updatedAt: Date.now(),
  });
  return {
    canceled: false,
    fileName: downloadName,
    recent,
  };
}

export async function exportImageWithBridge(payload: {
  suggestedName: string;
  dataUrl?: string;
  psdBytes?: Uint8Array;
  format: ExportFormat;
}): Promise<{ canceled: boolean; fileName?: string }> {
  if (isElectronEnv() && window.desktopBridge) {
    return window.desktopBridge.exportImage({
      suggestedName: payload.suggestedName,
      dataUrl: payload.dataUrl,
      base64Data: payload.psdBytes ? uint8ArrayToBase64(payload.psdBytes) : undefined,
      format: payload.format,
    });
  }
  const ext = payload.format === 'jpeg' ? 'jpg' : payload.format;
  const baseName = payload.suggestedName.replace(/\.[^/.]+$/, '');
  const downloadName = `${baseName}.${ext}`;
  if (payload.psdBytes) {
    const copy = new Uint8Array(payload.psdBytes);
    triggerBrowserDownload(new Blob([copy.buffer], { type: 'application/octet-stream' }), downloadName);
  } else if (payload.dataUrl) {
    triggerBrowserDownload(payload.dataUrl, downloadName);
  }
  return {
    canceled: false,
    fileName: downloadName,
  };
}
