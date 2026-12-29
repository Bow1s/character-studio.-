'use strict';

const { app, BrowserWindow, Menu, shell, dialog, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { comfyRequest, ALLOWED_PATH_RE } = require('./comfy-client');
const { autoUpdater } = require('electron-updater');

let mainWindow;
let autoUpdateEnabled = true;
let manualCheck = false;

const userData = app.getPath('userData');
const dataFile = path.join(userData, 'data.json');
const backupDir = path.join(userData, 'backups');
const BACKUP_INTERVAL_MS = 10 * 60 * 1000;
const MAX_BACKUPS = 30;

/* ------------------------------------------------------------------ */
/* Local storage: data.json + rotating backups                         */
/* ------------------------------------------------------------------ */

function ensureDirs() {
  fs.mkdirSync(userData, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return null;
  }
}

function listBackupFiles() {
  try {
    return fs.readdirSync(backupDir).filter(name => /^data-.*\.json$/.test(name)).sort();
  } catch (error) {
    return [];
  }
}

function listBackups() {
  return listBackupFiles().reverse().map(name => {
    try {
      const stat = fs.statSync(path.join(backupDir, name));
      return { name, size: stat.size, date: stat.mtimeMs };
    } catch (error) {
      return null;
    }
  }).filter(Boolean);
}

function makeBackup(force = false) {
  try {
    ensureDirs();
    if (!fs.existsSync(dataFile)) return null;
    const files = listBackupFiles();
    if (!force && files.length) {
      const newest = fs.statSync(path.join(backupDir, files[files.length - 1])).mtimeMs;
      if (Date.now() - newest < BACKUP_INTERVAL_MS) return null;
    }
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    let name = `data-${stamp}.json`;
    let i = 1;
    while (fs.existsSync(path.join(backupDir, name))) {
      name = `data-${stamp}-${i++}.json`;
    }
    const target = path.join(backupDir, name);
    fs.copyFileSync(dataFile, target);
    const all = listBackupFiles();
    while (all.length > MAX_BACKUPS) {
      fs.unlinkSync(path.join(backupDir, all.shift()));
    }
    return target;
  } catch (error) {
    return null;
  }
}

function writeData(data) {
  ensureDirs();
  if (fs.existsSync(dataFile)) makeBackup(false);
  const tmp = dataFile + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
  fs.renameSync(tmp, dataFile);
}

function listBackupsInfo() {
  return listBackups();
}

ipcMain.handle('store:load', () => {
  ensureDirs();
  return readJson(dataFile);
});

ipcMain.handle('store:save', (_event, data) => {
  writeData(data);
  return true;
});

ipcMain.on('store:save-sync', (event, data) => {
  try {
    writeData(data);
    event.returnValue = true;
  } catch (error) {
    event.returnValue = false;
  }
});

ipcMain.handle('store:backups', () => listBackupsInfo());

ipcMain.handle('store:backup-now', () => {
  const file = makeBackup(true);
  return file ? path.basename(file) : null;
});

ipcMain.handle('store:restore', (_event, name) => {
  const safeName = path.basename(String(name || ''));
  const source = path.join(backupDir, safeName);
  if (!/^data-.*\.json$/.test(safeName) || !fs.existsSync(source)) {
    throw new Error('Резервная копия не найдена');
  }
  if (fs.existsSync(dataFile)) makeBackup(true);
  fs.copyFileSync(source, dataFile);
  return readJson(dataFile);
});

ipcMain.handle('store:open-data', () => {
  ensureDirs();
  return shell.openPath(userData);
});

ipcMain.handle('store:open-backups', () => {
  ensureDirs();
  return shell.openPath(backupDir);
});

/* ------------------------------------------------------------------ */
/* Auto-updater                                                        */
/* ------------------------------------------------------------------ */

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

function checkUpdates(manual = false) {
  manualCheck = manual;
  if (!app.isPackaged) {
    if (manual) {
      dialog.showMessageBox({
        type: 'info',
        title: 'Проверка обновлений',
        message: 'Проверка обновлений работает только в собранной версии приложения.'
      });
    }
    return;
  }
  autoUpdater.checkForUpdates().catch(() => { /* ошибка придёт событием error */ });
}

autoUpdater.on('update-available', info => {
  const version = info && info.version ? info.version : '';
  dialog.showMessageBox({
    type: 'info',
    title: 'Доступно обновление',
    message: version ? `Доступна версия ${version}.` : 'Доступно обновление.',
    detail: 'Загрузка начнётся автоматически.'
  });
});

autoUpdater.on('update-not-available', () => {
  if (!manualCheck) return;
  manualCheck = false;
  dialog.showMessageBox({
    type: 'info',
    title: 'Проверка обновлений',
    message: 'Установлена последняя версия.',
    detail: `Текущая версия: ${app.getVersion()}.`
  });
});

autoUpdater.on('update-downloaded', async () => {
  manualCheck = false;
  const result = await dialog.showMessageBox({
    type: 'info',
    buttons: ['Обновить и перезапустить', 'Позже'],
    defaultId: 0,
    cancelId: 1,
    title: 'Обновление готово',
    message: 'Новая версия CHARACTER STUDIO загружена.'
  });
  if (result.response === 0) {
    autoUpdater.quitAndInstall();
  }
});

autoUpdater.on('error', error => {
  if (!manualCheck) return;
  manualCheck = false;
  dialog.showMessageBox({
    type: 'warning',
    title: 'Проверка обновлений',
    message: 'Не удалось проверить обновления.',
    detail: error && error.message ? error.message : String(error)
  });
});

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('app:set-auto-update', (_event, enabled) => {
  autoUpdateEnabled = !!enabled;
});

ipcMain.handle('app:check-updates', () => {
  checkUpdates(true);
  return true;
});

/* ------------------------------------------------------------------ */
/* ComfyUI HTTP bridge (renderer -> main, without CORS limits)         */
/* ------------------------------------------------------------------ */

ipcMain.handle('comfy:request', async (_event, payload) => {
  const { base, path: reqPath, method, body } = payload || {};
  if (typeof reqPath !== 'string' || !ALLOWED_PATH_RE.test(reqPath)) {
    throw new Error('Недопустимый путь запроса к ComfyUI');
  }
  if (method && !['GET', 'POST'].includes(method)) {
    throw new Error('Недопустимый метод запроса');
  }
  return comfyRequest(base, reqPath, method || 'GET', body === undefined ? null : body);
});

/* ------------------------------------------------------------------ */
/* Window & menu                                                       */
/* ------------------------------------------------------------------ */

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 960,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: '#faf6fc',
    title: 'CHARACTER STUDIO 3.0',
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

const template = [
  {
    label: 'Файл',
    submenu: [
      { label: 'Открыть папку данных', click: () => { ensureDirs(); shell.openPath(userData); } },
      { type: 'separator' },
      {
        label: 'Перезагрузить программу',
        accelerator: 'Ctrl+R',
        click: () => mainWindow?.reload()
      },
      { type: 'separator' },
      { role: 'quit', label: 'Выход' }
    ]
  },
  {
    label: 'Вид',
    submenu: [
      { role: 'zoomIn', label: 'Увеличить' },
      { role: 'zoomOut', label: 'Уменьшить' },
      { role: 'resetZoom', label: 'Обычный масштаб' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Полный экран' }
    ]
  },
  {
    label: 'Справка',
    submenu: [
      { label: 'Проверить обновления', click: () => checkUpdates(true) },
      {
        label: 'О программе',
        click: () => dialog.showMessageBox({
          type: 'info',
          title: 'О программе',
          message: 'CHARACTER STUDIO 3.0',
          detail: `Версия ${app.getVersion()}. Данные хранятся локально в папке:\n${userData}`
        })
      }
    ]
  }
];

app.whenReady().then(() => {
  ensureDirs();
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  createWindow();

  setTimeout(() => {
    if (autoUpdateEnabled) checkUpdates(false);
  }, 5000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
