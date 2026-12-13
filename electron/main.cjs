const { app, BrowserWindow, ipcMain, protocol, screen, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Must be called before app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

app.setPath('userData', path.join(app.getPath('appData'), 'BJJ Family - 2 Telas'));

const gotTheLock = app.requestSingleInstanceLock();

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const distDir = path.join(__dirname, '../dist');
const stateFilePath = () => path.join(app.getPath('userData'), 'scoreboard-state.json');

let controlWindow = null;
let displayWindow = null;
let latestScoreboardState = null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '') {
      pathname = '/index.html';
    }

    const safeRelative = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(distDir, safeRelative);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.promises.readFile(filePath);

    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
      },
    });
  });
}

function getWindowUrl(routeHash) {
  if (isDev) {
    return `${process.env.VITE_DEV_SERVER_URL}/#/${routeHash}`;
  }
  return `app://placar/index.html#/${routeHash}`;
}

function loadPersistedData() {
  try {
    const file = stateFilePath();
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Erro ao ler estado salvo:', err);
  }
  return null;
}

function savePersistedData(data) {
  try {
    const file = stateFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erro ao salvar estado:', err);
  }
}

function attachFullscreenShortcuts(win) {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      win.setFullScreen(false);
    }
  });
}

function createDisplayWindow() {
  if (displayWindow && !displayWindow.isDestroyed()) {
    displayWindow.show();
    displayWindow.focus();
    return;
  }

  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const secondary = displays.find((d) => d.id !== primary.id);

  const windowOptions = {
    title: 'Placar BJJ Family — Tela 2 (Placar)',
    width: secondary ? secondary.bounds.width : 1200,
    height: secondary ? secondary.bounds.height : 760,
    x: secondary ? secondary.bounds.x : undefined,
    y: secondary ? secondary.bounds.y : undefined,
    backgroundColor: '#171717',
    autoHideMenuBar: true,
    fullscreen: Boolean(secondary),
    icon: path.join(__dirname, '../build/logo-bjj-family.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  };

  displayWindow = new BrowserWindow(windowOptions);
  attachFullscreenShortcuts(displayWindow);
  displayWindow.loadURL(getWindowUrl('display'));

  displayWindow.webContents.on('did-finish-load', () => {
    if (latestScoreboardState && displayWindow && !displayWindow.isDestroyed()) {
      displayWindow.webContents.send('scoreboard:state', latestScoreboardState);
    }
  });

  displayWindow.on('closed', () => {
    displayWindow = null;
  });
}

function createControlWindow() {
  const primary = screen.getPrimaryDisplay();
  const displays = screen.getAllDisplays();
  const hasSecondary = displays.length > 1;

  controlWindow = new BrowserWindow({
    title: 'Placar BJJ Family — Tela 1 (Juiz)',
    width: Math.min(1366, primary.workAreaSize.width),
    height: Math.min(820, primary.workAreaSize.height),
    x: hasSecondary ? primary.bounds.x : undefined,
    y: hasSecondary ? primary.bounds.y : undefined,
    backgroundColor: '#171717',
    autoHideMenuBar: true,
    fullscreen: true,
    icon: path.join(__dirname, '../build/logo-bjj-family.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  attachFullscreenShortcuts(controlWindow);
  controlWindow.loadURL(getWindowUrl('control'));

  controlWindow.on('closed', () => {
    controlWindow = null;
    if (displayWindow && !displayWindow.isDestroyed()) {
      displayWindow.close();
    }
  });
}

function registerIpcHandlers() {
  ipcMain.on('scoreboard:update', (_event, state) => {
    latestScoreboardState = state;
    if (displayWindow && !displayWindow.isDestroyed()) {
      displayWindow.webContents.send('scoreboard:state', state);
    }
  });

  ipcMain.handle('scoreboard:get-state', () => {
    return latestScoreboardState;
  });

  ipcMain.handle('storage:load', () => {
    return loadPersistedData();
  });

  ipcMain.handle('storage:save', (_event, payload) => {
    savePersistedData(payload);
    return true;
  });

  ipcMain.handle('window:toggle-fullscreen', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      const next = !win.isFullScreen();
      win.setFullScreen(next);
      return next;
    }
    return false;
  });

  ipcMain.handle('window:open-display', () => {
    createDisplayWindow();
    return true;
  });

  ipcMain.handle('window:toggle-display-fullscreen', () => {
    if (!displayWindow || displayWindow.isDestroyed()) {
      createDisplayWindow();
    }
    if (displayWindow && !displayWindow.isDestroyed()) {
      const next = !displayWindow.isFullScreen();
      displayWindow.setFullScreen(next);
      return next;
    }
    return false;
  });

  ipcMain.handle('window:is-display-open', () => {
    return Boolean(displayWindow && !displayWindow.isDestroyed());
  });

  // Exportação 100% offline do PDF do campeonato via Electron printToPDF
  ipcMain.handle('pdf:export-championship', async (_event, { html, defaultFileName }) => {
    let printWin = null;
    let tempHtmlPath = null;
    try {
      const saveResult = await dialog.showSaveDialog(controlWindow || undefined, {
        title: 'Salvar PDF do Campeonato',
        defaultPath: path.join(
          app.getPath('documents'),
          defaultFileName || 'Campeonato-BJJ-Family.pdf'
        ),
        filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return { saved: false, canceled: true };
      }

      tempHtmlPath = path.join(os.tmpdir(), `bjj-family-print-${Date.now()}.html`);
      await fs.promises.writeFile(tempHtmlPath, html, 'utf-8');

      printWin = new BrowserWindow({
        show: false,
        width: 900,
        height: 1200,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
        },
      });

      await printWin.loadFile(tempHtmlPath);
      const pdfBuffer = await printWin.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        preferCSSPageSize: true,
      });

      await fs.promises.writeFile(saveResult.filePath, pdfBuffer);
      await shell.openPath(saveResult.filePath);

      return { saved: true, filePath: saveResult.filePath };
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      return { saved: false, error: err?.message || String(err) };
    } finally {
      if (printWin && !printWin.isDestroyed()) {
        printWin.destroy();
      }
      if (tempHtmlPath && fs.existsSync(tempHtmlPath)) {
        fs.promises.unlink(tempHtmlPath).catch(() => {});
      }
    }
  });

  // Exportar campeonato em arquivo único (.bjjfamily) para transferir entre Windows e Mac
  ipcMain.handle('championship:export-file', async (_event, { content, defaultFileName }) => {
    try {
      const saveResult = await dialog.showSaveDialog(controlWindow || undefined, {
        title: 'Exportar Campeonato (.bjjfamily)',
        defaultPath: path.join(
          app.getPath('documents'),
          defaultFileName || 'Campeonato-BJJ-Family.bjjfamily'
        ),
        filters: [
          { name: 'Campeonato BJJ Family', extensions: ['bjjfamily'] },
          { name: 'JSON', extensions: ['json'] },
        ],
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return { saved: false, canceled: true };
      }

      await fs.promises.writeFile(saveResult.filePath, content, 'utf-8');
      return { saved: true, filePath: saveResult.filePath };
    } catch (err) {
      console.error('Erro ao exportar arquivo do campeonato:', err);
      return { saved: false, error: err?.message || String(err) };
    }
  });

  // Importar campeonato de arquivo único (.bjjfamily)
  ipcMain.handle('championship:import-file', async () => {
    try {
      const openResult = await dialog.showOpenDialog(controlWindow || undefined, {
        title: 'Importar Campeonato (.bjjfamily)',
        properties: ['openFile'],
        filters: [
          { name: 'Campeonato BJJ Family', extensions: ['bjjfamily', 'json'] },
        ],
      });

      if (openResult.canceled || openResult.filePaths.length === 0) {
        return { loaded: false, canceled: true };
      }

      const filePath = openResult.filePaths[0];
      const content = await fs.promises.readFile(filePath, 'utf-8');
      return {
        loaded: true,
        fileName: path.basename(filePath),
        content,
      };
    } catch (err) {
      console.error('Erro ao importar arquivo do campeonato:', err);
      return { loaded: false, error: err?.message || String(err) };
    }
  });
}

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (controlWindow) {
      if (controlWindow.isMinimized()) controlWindow.restore();
      controlWindow.focus();
    }
  });

  app.whenReady().then(() => {
    if (!isDev) {
      registerAppProtocol();
    }
    registerIpcHandlers();
    createDisplayWindow();
    createControlWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createDisplayWindow();
        createControlWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
