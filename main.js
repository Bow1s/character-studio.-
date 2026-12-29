
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: '#faf6fc',
    title: 'CHARACTER STUDIO 3.0',
    webPreferences: {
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

function checkUpdates() {
  autoUpdater.checkForUpdates().catch(error => {
    dialog.showMessageBox({
      type: 'warning',
      title: 'Проверка обновлений',
      message: 'Не удалось проверить обновления.',
      detail: error.message
    });
  });
}

autoUpdater.on('update-available', info => {
  dialog.showMessageBox({
    type: 'info',
    title: 'Доступно обновление',
    message: `Доступна версия ${info.version}.`,
    detail: 'Загрузка начнётся автоматически.'
  });
});

autoUpdater.on('update-downloaded', async () => {
  const result = await dialog.showMessageBox({
    type: 'info',
    buttons: ['Обновить и перезапустить', 'Позже'],
    defaultId: 0,
    title: 'Обновление готово',
    message: 'Новая версия CHARACTER STUDIO загружена.'
  });

  if (result.response === 0) {
    autoUpdater.quitAndInstall();
  }
});

const template = [
  {
    label: 'Файл',
    submenu: [
      { label: 'Перезагрузить программу', accelerator: 'Ctrl+R',
        click: () => mainWindow?.reload() },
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
      { label: 'Проверить обновления', click: checkUpdates },
      {
        label: 'О программе',
        click: () => dialog.showMessageBox({
          type: 'info',
          title: 'О программе',
          message: 'CHARACTER STUDIO 3.0',
          detail: `Версия ${app.getVersion()}. Данные хранятся локально.`
        })
      }
    ]
  }
];

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  createWindow();

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  setTimeout(checkUpdates, 5000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
