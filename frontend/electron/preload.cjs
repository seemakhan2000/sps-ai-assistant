
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("spsDesktop", {
  isDesktop: true,
  platform: process.platform,
  appName: "SPS AI Assistant"
});
