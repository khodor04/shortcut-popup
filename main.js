const { app, BrowserWindow, ipcMain, shell, dialog, globalShortcut, Tray, Menu, nativeImage } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs   = require('fs');
const zlib = require('zlib');

const SHORTCUTS_FILE = () => path.join(app.getPath('userData'), 'shortcuts.json');
const POSITION_FILE  = () => path.join(app.getPath('userData'), 'window-position.json');
const SETTINGS_FILE  = () => path.join(app.getPath('userData'), 'settings.json');

let win, tray;

// ─── Tray icon (generated PNG, no external file needed) ───
function createTrayIconBuffer() {
  function crc32(buf) {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c;
    }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ t[(c ^ buf[i]) & 0xFF];
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function mkchunk(type, data) {
    const tb = Buffer.from(type, 'ascii');
    const lb = Buffer.alloc(4); lb.writeUInt32BE(data.length);
    const cb = Buffer.alloc(4); cb.writeUInt32BE(crc32(Buffer.concat([tb, data])));
    return Buffer.concat([lb, tb, data, cb]);
  }
  const sz = 32, cx = sz / 2 - 0.5, cy = sz / 2 - 0.5, r = sz / 2 - 1.5;
  const rows = [];
  for (let y = 0; y < sz; y++) {
    rows.push(0);
    for (let x = 0; x < sz; x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      rows.push(...(d <= r ? [99, 102, 241, 255] : [0, 0, 0, 0]));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(sz, 0); ihdr.writeUInt32BE(sz, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    mkchunk('IHDR', ihdr),
    mkchunk('IDAT', zlib.deflateSync(Buffer.from(rows))),
    mkchunk('IEND', Buffer.alloc(0)),
  ]);
}

// ─── Settings ─────────────────────────────────────────────
function loadSettings() {
  try {
    return { hotkey: 'Alt+Shift+S', compact: false, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf-8')) };
  } catch { return { hotkey: 'Alt+Shift+S', compact: false }; }
}
function saveSettings(s) {
  try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(s, null, 2)); } catch {}
}

// ─── Position ─────────────────────────────────────────────
function loadPosition() {
  try { return JSON.parse(fs.readFileSync(POSITION_FILE(), 'utf-8')); } catch { return null; }
}
function savePosition(x, y) {
  try { fs.writeFileSync(POSITION_FILE(), JSON.stringify({ x, y })); } catch {}
}

// ─── Hotkey ───────────────────────────────────────────────
function registerHotkey(accelerator) {
  try {
    globalShortcut.unregisterAll();
    globalShortcut.register(accelerator, () => { if (win) win.webContents.send('toggle-panel'); });
  } catch {}
}

// ─── Snap to edge ─────────────────────────────────────────
function snapToEdge(x, y) {
  const { screen } = require('electron');
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
  const [ww, wh] = win.getSize();
  const SNAP = 35;
  let nx = x, ny = y;
  if (x <= SNAP) nx = 0;
  else if (x + ww >= sw - SNAP) nx = sw - ww;
  if (y <= SNAP) ny = 0;
  else if (y + wh >= sh - SNAP) ny = sh - wh;
  if (nx !== x || ny !== y) { win.setPosition(nx, ny, true); savePosition(nx, ny); }
}

// ─── Tray ─────────────────────────────────────────────────
function setupTray() {
  tray = new Tray(nativeImage.createFromBuffer(createTrayIconBuffer()));
  tray.setToolTip('Shortcut Popup — Click to toggle');
  tray.on('click', () => { if (win) win.webContents.send('toggle-panel'); });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Shortcut Popup', enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

// ─── Window ───────────────────────────────────────────────
function createWindow() {
  const settings  = loadSettings();
  const savedPos  = loadPosition();

  win = new BrowserWindow({
    width: 70, height: 70,
    x: savedPos?.x, y: savedPos?.y ?? 80,
    transparent: true, frame: false,
    alwaysOnTop: true, resizable: false,
    skipTaskbar: true, show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false,
    }
  });

  win.loadFile('index.html');
  win.setAlwaysOnTop(true, 'screen-saver');

  if (!savedPos) {
    const { screen } = require('electron');
    const { width: sw } = screen.getPrimaryDisplay().workAreaSize;
    win.setPosition(sw - 90, 80);
  }

  win.once('ready-to-show', () => win.show());

  let snapDebounce;
  win.on('moved', () => {
    const [x, y] = win.getPosition();
    savePosition(x, y);
    clearTimeout(snapDebounce);
    snapDebounce = setTimeout(() => snapToEdge(x, y), 350);
  });

  registerHotkey(settings.hotkey);
  setupTray();
}

// ─── IPC ──────────────────────────────────────────────────
ipcMain.handle('resize-window', (e, w, h) => win?.setSize(w, h));

// Try to focus an already-open window; fall back to opening fresh.
// Folder: scans Shell.Application for an Explorer window at that path.
// App:    matches a running process by executable path.
// File:   matches an open window whose title contains the filename.
function focusOrOpen(type, p) {
  if (type === 'url') { shell.openExternal(p); return; }

  const pEsc      = p.replace(/'/g, "''");
  const nameEsc   = path.basename(p, path.extname(p)).replace(/'/g, "''");

  const scripts = {
    folder: `$s=New-Object -ComObject Shell.Application
$wsc=New-Object -ComObject WScript.Shell
foreach($w in $s.Windows()){
  if($w.LocationPath-eq'${pEsc}'){
    $h=[long]$w.HWND
    $proc=[System.Diagnostics.Process]::GetProcesses()|?{$_.MainWindowHandle.ToInt64()-eq$h}|select -First 1
    if($proc-and($wsc.AppActivate($proc.Id))){exit 0}
    exit 1
  }
}
exit 1`,

    app: `$wsc=New-Object -ComObject WScript.Shell
$proc=[System.Diagnostics.Process]::GetProcesses()|?{try{$_.MainModule.FileName-eq'${pEsc}'}catch{$false}}|select -First 1
if($proc-and$proc.MainWindowHandle.ToInt64()-ne 0-and($wsc.AppActivate($proc.Id))){exit 0}
exit 1`,

    file: `$wsc=New-Object -ComObject WScript.Shell
$proc=[System.Diagnostics.Process]::GetProcesses()|?{$_.MainWindowTitle-like'*${nameEsc}*'-and$_.MainWindowHandle.ToInt64()-ne 0}|select -First 1
if($proc-and($wsc.AppActivate($proc.Id))){exit 0}
exit 1`,
  };

  const script = scripts[type] ?? scripts.file;
  execFile(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { timeout: 3000 },
    (err) => { if (err) shell.openPath(p); }
  );
}

ipcMain.handle('open-shortcut', (e, { type, path: p }) => focusOrOpen(type, p));

// Temporarily lower always-on-top so native dialogs appear on top of the app window.
async function withDialog(fn) {
  win.setAlwaysOnTop(false);
  try { return await fn(); }
  finally { win.setAlwaysOnTop(true, 'screen-saver'); }
}

ipcMain.handle('select-folder', () => withDialog(async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: 'Select folder' });
  return r.canceled ? null : r.filePaths[0];
}));

ipcMain.handle('select-app', () => withDialog(async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'], title: 'Select application',
    filters: [{ name: 'Executable', extensions: ['exe', 'cmd', 'bat', 'lnk'] }],
  });
  return r.canceled ? null : r.filePaths[0];
}));

ipcMain.handle('select-file', () => withDialog(async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'], title: 'Select file',
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return r.canceled ? null : r.filePaths[0];
}));

ipcMain.on('start-drag', (event, filePath) => {
  event.sender.startDrag({
    file: filePath,
    icon: nativeImage.createFromBuffer(createTrayIconBuffer()),
  });
});

ipcMain.handle('load-shortcuts', () => {
  try { return JSON.parse(fs.readFileSync(SHORTCUTS_FILE(), 'utf-8')); } catch { return []; }
});

ipcMain.handle('save-shortcuts', (e, s) => {
  try { fs.writeFileSync(SHORTCUTS_FILE(), JSON.stringify(s, null, 2)); } catch {}
});

ipcMain.handle('validate-shortcuts', (e, paths) =>
  paths.map(p => { if (!p) return true; try { return fs.existsSync(p); } catch { return false; } })
);

ipcMain.handle('load-settings', () => loadSettings());
ipcMain.handle('save-settings', (e, s) => saveSettings(s));

ipcMain.handle('set-hotkey', (e, accelerator) => {
  try {
    globalShortcut.unregisterAll();
    const ok = globalShortcut.register(accelerator, () => { if (win) win.webContents.send('toggle-panel'); });
    if (ok) { const s = loadSettings(); s.hotkey = accelerator; saveSettings(s); return { ok: true }; }
    registerHotkey(loadSettings().hotkey);
    return { ok: false, error: 'Already in use' };
  } catch (err) {
    registerHotkey(loadSettings().hotkey);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('export-shortcuts', () => withDialog(async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export shortcuts', defaultPath: 'shortcuts.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled) return false;
  try { fs.writeFileSync(filePath, fs.readFileSync(SHORTCUTS_FILE(), 'utf-8')); return true; } catch { return false; }
}));

ipcMain.handle('import-shortcuts', () => withDialog(async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Import shortcuts', properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePaths.length) return null;
  try { const d = JSON.parse(fs.readFileSync(filePaths[0], 'utf-8')); return Array.isArray(d) ? d : null; }
  catch { return null; }
}));

ipcMain.handle('get-position',           () => win?.getPosition() ?? [0, 0]);
ipcMain.handle('get-screen-size',        () => { const { screen } = require('electron'); return screen.getPrimaryDisplay().workAreaSize; });
ipcMain.handle('get-login-item-settings',() => app.getLoginItemSettings());
ipcMain.handle('set-login-item-settings',(e, enable) => app.setLoginItemSettings({ openAtLogin: enable, path: app.getPath('exe') }));
ipcMain.handle('quit-app',               () => app.quit());

// ─── Lifecycle ────────────────────────────────────────────
app.whenReady().then(createWindow);
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
