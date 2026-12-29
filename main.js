const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: '#faf6fc',
    autoHideMenuBar: false,
    title: 'CHARACTER STUDIO 3.0',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

const menu = [
  { label: 'Файл', submenu: [
    { label: 'Перезагрузить программу', accelerator: 'Ctrl+R', click: (_item, win) => win?.reload() },
    { type: 'separator' },
    { role: 'quit', label: 'Выход' }
  ]},
  { label: 'Вид', submenu: [
    { role: 'zoomIn', label: 'Увеличить' },
    { role: 'zoomOut', label: 'Уменьшить' },
    { role: 'resetZoom', label: 'Обычный масштаб' },
    { type: 'separator' },
    { role: 'togglefullscreen', label: 'Полный экран' }
  ]},
  { label: 'Справка', submenu: [
    { label: 'О программе', click: () => require('electron').dialog.showMessageBox({
      type: 'info', title: 'О программе', message: 'CHARACTER STUDIO 3.0',
      detail: 'Настольная офлайн-студия персонажей и промптов. Данные хранятся локально на этом компьютере.'
    }) }
  ]}
];

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
