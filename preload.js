const electron = require("electron");
const contextBridge = electron.contextBridge;
const ipcRenderer = electron.ipcRenderer;

contextBridge.exposeInMainWorld("electronAPI", {
    // Expose CRUD methods
    getAnimes: () => ipcRenderer.invoke("get-animes"),
    addAnime: (anime) => ipcRenderer.invoke("add-anime", anime),
    deleteAnime: (id) => ipcRenderer.invoke("delete-anime", id),
    editAnime: (anime) => ipcRenderer.invoke("edit-anime", anime),
});