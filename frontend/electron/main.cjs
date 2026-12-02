
const {
  app,
  BrowserWindow,
  shell,
  session,
  desktopCapturer,
} = require("electron");

const path = require("path");

let mainWindow;

const isDev = !app.isPackaged;

const APP_URL = isDev
  ? "http://localhost:3000"
  : "https://sps-ai-assistant-sug8.vercel.app/";

// Escape text before inserting it into picker HTML.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

// Visual screen and window selection.
function chooseCaptureSource(sources) {
  return new Promise((resolve) => {
    let completed = false;

    const picker = new BrowserWindow({
      width: 1000,
      height: 720,
      minWidth: 700,
      minHeight: 500,
      title: "Choose what to share",
      parent: mainWindow || undefined,
      modal: Boolean(mainWindow),
      show: false,
      autoHideMenuBar: true,
      backgroundColor: "#0A0A0B",
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    function finish(source) {
      if (completed) return;

      completed = true;
      resolve(source || null);

      if (!picker.isDestroyed()) {
        picker.close();
      }
    }

    picker.on("closed", () => {
      if (!completed) {
        completed = true;
        resolve(null);
      }
    });

    // Handle source selection from the visual picker.
    picker.webContents.on("will-navigate", (event, url) => {
      if (!url.startsWith("sps-capture://")) return;

      event.preventDefault();

      try {
        const parsed = new URL(url);

        if (parsed.hostname === "cancel") {
          finish(null);
          return;
        }

        if (parsed.hostname === "select") {
          const sourceId = decodeURIComponent(
            parsed.pathname.slice(1)
          );

          const selected = sources.find(
            (source) => source.id === sourceId
          );

          finish(selected || null);
        }
      } catch (error) {
        console.error("Source selection error:", error);
        finish(null);
      }
    });

    const cards = sources.map((source) => {
      const type = source.id.startsWith("screen:")
        ? "DESKTOP"
        : "WINDOW";

      const name = escapeHtml(source.name);
      const id = escapeHtml(source.id);
      const thumbnail = source.thumbnail.toDataURL();

      return `
        <button
          class="source-card"
          data-source-id="${id}"
          type="button"
        >
          <img src="${thumbnail}" alt="${name}" />

          <div class="source-info">
            <span class="source-type">${type}</span>
            <span class="source-name">${name}</span>
          </div>
        </button>
      `;
    }).join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Choose what to share</title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 30px;
            background: #0a0a0b;
            color: white;
            font-family: Arial, sans-serif;
          }

          h1 {
            font-size: 25px;
            margin: 0 0 8px;
          }

          .subtitle {
            color: #9ca3af;
            font-size: 14px;
            margin-bottom: 28px;
          }

          .source-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
          }

          .source-card {
            overflow: hidden;
            text-align: left;
            padding: 0;
            border: 2px solid #303039;
            border-radius: 12px;
            background: #17171c;
            color: white;
            cursor: pointer;
            transition: border-color 0.2s, transform 0.2s;
          }

          .source-card:hover {
            border-color: #3b82f6;
            transform: translateY(-2px);
          }

          .source-card img {
            display: block;
            width: 100%;
            height: 190px;
            object-fit: contain;
            background: #050505;
          }

          .source-info {
            display: flex;
            flex-direction: column;
            gap: 7px;
            padding: 13px;
          }

          .source-type {
            color: #60a5fa;
            font-size: 11px;
            font-weight: bold;
            letter-spacing: 1px;
          }

          .source-name {
            font-size: 14px;
            font-weight: 600;
            overflow-wrap: anywhere;
          }

          .footer {
            display: flex;
            justify-content: flex-end;
            margin-top: 28px;
          }

          .cancel {
            padding: 11px 25px;
            border: 1px solid #3b3b44;
            border-radius: 8px;
            color: white;
            background: #202027;
            cursor: pointer;
          }

          .cancel:hover {
            background: #303039;
          }

          @media (max-width: 650px) {
            .source-grid {
              grid-template-columns: 1fr;
            }
          }
        </style>
      </head>

      <body>
        <h1>Choose what to share</h1>

        <p class="subtitle">
          Select a desktop screen or an application window.
        </p>

        <div class="source-grid">
          ${cards}
        </div>

        <div class="footer">
          <button class="cancel" id="cancel">
            Cancel
          </button>
        </div>

        <script>
          document.querySelectorAll("[data-source-id]")
            .forEach((card) => {
              card.addEventListener("click", () => {
                const id = card.dataset.sourceId;

                window.location.href =
                  "sps-capture://select/" +
                  encodeURIComponent(id);
              });
            });

          document.getElementById("cancel")
            .addEventListener("click", () => {
              window.location.href = "sps-capture://cancel";
            });
        </script>
      </body>
      </html>
    `;

    picker.once("ready-to-show", () => {
      picker.show();
    });

    picker.loadURL(
      "data:text/html;charset=utf-8," +
      encodeURIComponent(html)
    );
  });
}

// Create the main application window.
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
      sandbox: true,
    },
  });

  // Keep the AI Assistant hidden from desktop captures.
  mainWindow.setContentProtection(true);

  mainWindow.loadURL(APP_URL);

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
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      callback(
        ["media", "display-capture"].includes(permission)
      );
    }
  );

  session.defaultSession.setDisplayMediaRequestHandler(
    async (request, callback) => {
      let callbackCalled = false;

      const respond = (options) => {
        if (callbackCalled) return;

        callbackCalled = true;
        callback(options);
      };

      try {
        const sources = await desktopCapturer.getSources({
          types: ["screen", "window"],
          thumbnailSize: {
            width: 480,
            height: 270,
          },
          fetchWindowIcons: true,
        });

        if (!sources.length) {
          respond({});
          return;
        }

        const selectedSource =
          await chooseCaptureSource(sources);

        if (!selectedSource) {
          respond({});
          return;
        }

        // Provide the actual selected Electron capture source.
        respond({
          video: selectedSource,
        });
      } catch (error) {
        console.error("Desktop capture error:", error);
        respond({});
      }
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
