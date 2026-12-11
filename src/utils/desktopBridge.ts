import { ExportFormat, RecentPicture } from '../types/editor';

const RECENT_STORAGE_KEY = 'aprc_recent_pictures_v1';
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
  // Keep compact dataUrl in browser fallback if under reasonable size (~450KB)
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
    // Retry without dataUrl if localStorage is tight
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

export function triggerBrowserDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function openImageWithBridge(): Promise<{
  canceled: boolean;
  fileName?: string;
  filePath?: string;
  dataUrl?: string;
  recent?: RecentPicture[];
}> {
  if (isElectronEnv() && window.desktopBridge) {
    return window.desktopBridge.openImage();
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.bmp';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({ canceled: true });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const recent = pushBrowserRecentPicture({
          fileName: file.name,
          dataUrl,
          updatedAt: Date.now(),
        });
        resolve({
          canceled: false,
          fileName: file.name,
          dataUrl,
          recent,
        });
      };
      reader.onerror = () => resolve({ canceled: true });
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

export async function saveImageWithBridge(payload: {
  filePath?: string;
  suggestedName: string;
  dataUrl: string;
  format: ExportFormat;
}): Promise<{
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  recent?: RecentPicture[];
}> {
  if (isElectronEnv() && window.desktopBridge) {
    return window.desktopBridge.saveImage(payload);
  }

  const ext = payload.format === 'jpeg' ? 'jpg' : payload.format;
  const baseName = payload.suggestedName.replace(/\.[^/.]+$/, '');
  const downloadName = `${baseName}.${ext}`;
  triggerBrowserDownload(payload.dataUrl, downloadName);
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
  dataUrl: string;
  format: ExportFormat;
}): Promise<{ canceled: boolean; fileName?: string }> {
  if (isElectronEnv() && window.desktopBridge) {
    return window.desktopBridge.exportImage(payload);
  }
  const ext = payload.format === 'jpeg' ? 'jpg' : payload.format;
  const baseName = payload.suggestedName.replace(/\.[^/.]+$/, '');
  const downloadName = `${baseName}.${ext}`;
  triggerBrowserDownload(payload.dataUrl, downloadName);
  return {
    canceled: false,
    fileName: downloadName,
  };
}
