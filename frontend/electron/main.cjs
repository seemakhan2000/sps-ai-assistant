
const {
  app,
  BrowserWindow,
  shell,
  session
} = require("electron");

const path = require("path");

let mainWindow;

const isDev = !app.isPackaged;

const APP_URL = isDev
  ? "http://localhost:3000"
  : "https://sps-ai-assistant-sug8.vercel.app/";

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    center: true,
    title: "SPS AI Assistant",
    backgroundColor: "#0A0A0B",
    autoHideMenuBar: true,

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadURL(APP_URL);

  // External websites open in the default browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith("https://") ||
      url.startsWith("http://")
    ) {
      shell.openExternal(url);
    }

    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // Microphone and camera permissions.
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      const allowedPermissions = [
        "media",
        "display-capture"
      ];

      if (allowedPermissions.includes(permission)) {
        callback(true);
        return;
      }

      callback(false);
    }
  );

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
