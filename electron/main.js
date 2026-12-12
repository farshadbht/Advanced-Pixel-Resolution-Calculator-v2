import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_RECENT = 7;

function getRecentStorePath() {
  return path.join(app.getPath('userData'), 'recent-pictures.json');
}

function readRecentList() {
  try {
    const storePath = getRecentStorePath();
    if (!fs.existsSync(storePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function writeRecentList(entries) {
  try {
    const storePath = getRecentStorePath();
    fs.writeFileSync(storePath, JSON.stringify(entries.slice(0, MAX_RECENT), null, 2), 'utf-8');
  } catch {
    // Ignore persistence errors
  }
}

function pushRecentEntry(filePath) {
  if (!filePath) return readRecentList();
  const fileName = path.basename(filePath);
  const existing = readRecentList().filter((item) => item.filePath !== filePath);
  const updated = [
    {
      filePath,
      fileName,
      updatedAt: Date.now(),
    },
    ...existing,
  ].slice(0, MAX_RECENT);
  writeRecentList(updated);
  return updated;
}

function mimeFromExtension(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.psd') return 'application/octet-stream';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.bmp') return 'image/bmp';
  if (ext === '.gif') return 'image/gif';
  return 'image/png';
}

function dataUrlToBuffer(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid data URL');
  }
  return Buffer.from(match[2], 'base64');
}

function buildFilterForFormat(format) {
  switch ((format || 'png').toLowerCase()) {
    case 'psd':
      return [{ name: 'Photoshop Document', extensions: ['psd'] }];
    case 'jpeg':
    case 'jpg':
      return [{ name: 'JPEG Image', extensions: ['jpg', 'jpeg'] }];
    case 'webp':
      return [{ name: 'WebP Image', extensions: ['webp'] }];
    case 'bmp':
      return [{ name: 'Bitmap Image', extensions: ['bmp'] }];
    default:
      return [{ name: 'PNG Image', extensions: ['png'] }];
  }
}

let mainWindow = null;
let splashWindow = null;

function createWindows() {
  // 1. Standalone frameless 3-second splash window (appears BEFORE main window)
  splashWindow = new BrowserWindow({
    width: 480,
    height: 250,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: '#FFFFFF',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));

  // 2. Main editor window created hidden until splash finishes at 3.0s
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 980,
    minHeight: 660,
    show: false,
    title: 'Advanced Pixel Resolution Calculator',
    autoHideMenuBar: true,
    backgroundColor: '#F5F6F7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const startUrl = process.env.ELECTRON_START_URL;
  if (startUrl && !app.isPackaged) {
    const sep = startUrl.includes('?') ? '&' : '?';
    mainWindow.loadURL(`${startUrl}${sep}electronSplash=1`);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { electronSplash: '1' },
    });
  }

  let mainLoaded = false;
  let splashElapsed = false;

  const revealMain = () => {
    if (!mainLoaded || !splashElapsed) return;
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  };

  mainWindow.once('ready-to-show', () => {
    mainLoaded = true;
    revealMain();
  });

  setTimeout(() => {
    splashElapsed = true;
    revealMain();
  }, 3000);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindows();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindows();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('dialog:openImage', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open Project or Image',
    properties: ['openFile'],
    filters: [
      {
        name: 'Projects & Images',
        extensions: ['psd', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'],
      },
      { name: 'Photoshop Document', extensions: ['psd'] },
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });

  if (result.canceled || !result.filePaths.length) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = mimeFromExtension(filePath);
  const recent = pushRecentEntry(filePath);

  if (ext === '.psd') {
    return {
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      isPsd: true,
      base64Data: buffer.toString('base64'),
      recent,
    };
  }

  return {
    canceled: false,
    filePath,
    fileName: path.basename(filePath),
    isPsd: false,
    dataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
    recent,
  };
});

ipcMain.handle('fs:readImagePath', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) {
    return { found: false };
  }
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = mimeFromExtension(filePath);
  const recent = pushRecentEntry(filePath);

  if (ext === '.psd') {
    return {
      found: true,
      filePath,
      fileName: path.basename(filePath),
      isPsd: true,
      base64Data: buffer.toString('base64'),
      recent,
    };
  }

  return {
    found: true,
    filePath,
    fileName: path.basename(filePath),
    isPsd: false,
    dataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
    recent,
  };
});

ipcMain.handle('dialog:saveImage', async (_event, payload) => {
  const { filePath, suggestedName, dataUrl, base64Data, format } = payload || {};
  let targetPath = filePath;

  if (!targetPath) {
    const ext = (format || 'psd').toLowerCase();
    const defaultName = suggestedName || `project.${ext}`;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Project / Image',
      defaultPath: defaultName,
      filters: [
        { name: 'Photoshop Document (.psd)', extensions: ['psd'] },
        { name: 'PNG Image (.png)', extensions: ['png'] },
        { name: 'JPEG Image (.jpg)', extensions: ['jpg', 'jpeg'] },
        { name: 'WebP Image (.webp)', extensions: ['webp'] },
        { name: 'Bitmap Image (.bmp)', extensions: ['bmp'] },
      ],
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    targetPath = result.filePath;
  }

  const buffer = base64Data
    ? Buffer.from(base64Data, 'base64')
    : dataUrlToBuffer(dataUrl);
  fs.writeFileSync(targetPath, buffer);
  const recent = pushRecentEntry(targetPath);

  return {
    canceled: false,
    filePath: targetPath,
    fileName: path.basename(targetPath),
    format: format || path.extname(targetPath).replace('.', '') || 'psd',
    recent,
  };
});

ipcMain.handle('dialog:exportImage', async (_event, payload) => {
  const { suggestedName, dataUrl, base64Data, format } = payload || {};
  const ext = (format || 'png').toLowerCase() === 'jpeg' ? 'jpg' : (format || 'png').toLowerCase();
  const baseName = (suggestedName || 'untitled').replace(/\.[^/.]+$/, '');

  const result = await dialog.showSaveDialog(mainWindow, {
    title: `Export as ${ext.toUpperCase()}`,
    defaultPath: `${baseName}.${ext}`,
    filters: buildFilterForFormat(ext),
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const buffer = base64Data
    ? Buffer.from(base64Data, 'base64')
    : dataUrlToBuffer(dataUrl);
  fs.writeFileSync(result.filePath, buffer);

  return {
    canceled: false,
    filePath: result.filePath,
    fileName: path.basename(result.filePath),
  };
});

ipcMain.handle('recent:get', async () => {
  return readRecentList();
});

ipcMain.handle('window:toggleFullscreen', async () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('window:isFullscreen', async () => {
  if (!mainWindow) return false;
  return mainWindow.isFullScreen();
});
