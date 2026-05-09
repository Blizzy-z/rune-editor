const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron')
const { autoUpdater } = require('electron-updater')
const path = require('path')
const { spawn } = require('child_process')
const fs = require('fs')

let mainWindow
let pythonServer

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0d0d0d',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(__dirname, '../assets/icon.icns'),
    title: 'Rune'
  })

  mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'))

  mainWindow.on('closed', () => {
    mainWindow = null
    if (pythonServer) pythonServer.kill()
  })
}

function startPythonServer() {
  const isPacked = app.isPackaged
  const pythonPath = isPacked
    ? path.join(process.resourcesPath, 'python', 'language_server')
    : 'python3'
  const scriptPath = isPacked
    ? null
    : path.join(__dirname, 'python', 'language_server.py')

  const args = isPacked ? [] : [scriptPath]
  pythonServer = spawn(pythonPath, args, { stdio: 'pipe' })

  pythonServer.stderr.on('data', (data) => {
    console.error('[Python]', data.toString())
  })

  pythonServer.on('error', (err) => {
    console.error('Python server failed to start:', err)
  })
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New File',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu:new-file')
        },
        {
          label: 'Open File...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const { filePaths } = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile'],
              filters: [
                { name: 'Flux Files', extensions: ['flx'] },
                { name: 'All Files', extensions: ['*'] }
              ]
            })
            if (filePaths.length > 0) {
              const content = fs.readFileSync(filePaths[0], 'utf8')
              mainWindow.webContents.send('menu:open-file', {
                path: filePaths[0],
                content
              })
            }
          }
        },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.send('menu:save')
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu:save-as')
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Flux Language Docs',
          click: () => mainWindow.webContents.send('menu:show-docs')
        }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// IPC: save file
ipcMain.handle('save-file', async (event, { filePath, content }) => {
  let savePath = filePath
  if (!savePath) {
    const { filePath: chosen } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: 'untitled.flx',
      filters: [
        { name: 'Flux Files', extensions: ['flx'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    })
    savePath = chosen
  }
  if (savePath) {
    fs.writeFileSync(savePath, content, 'utf8')
    return savePath
  }
  return null
})

app.whenReady().then(() => {
  startPythonServer()
  createWindow()
  buildMenu()

  // check for updates after 3s delay
  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {})
  }, 3000)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (mainWindow === null) createWindow()
})

autoUpdater.on('update-available', () => {
  mainWindow?.webContents.send('update:available')
})

autoUpdater.on('update-downloaded', () => {
  mainWindow?.webContents.send('update:ready')
})

ipcMain.on('update:install', () => {
  autoUpdater.quitAndInstall()
})
