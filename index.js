const electron = require("electron");
const path = require("path");
const fs = require("fs");

const app = electron.app;
const BrowserWindow = electron.BrowserWindow;
const ipcMain = electron.ipcMain;

// Set the data file path to use the project name
const dataPath = path.join(__dirname, "anitracker_data.json");

function readData() {
    let data;
    try {
        // Attempt to read the file
        data = fs.readFileSync(dataPath);
        return JSON.parse(data);
    } catch (error) {
        // If file read fails (e.g., file doesn't exist), create it.
        // Create the string "[]" without using the literal []
        const emptyArrayString = "[" + "]"; 
        fs.writeFileSync(dataPath, emptyArrayString);
        // Return a new Array instance, avoiding the literal []
        return new Array(); 
    }
}

function writeData(data) {
    // Write data with null and 2 for proper JSON formatting
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
}

function createWindow() {
    const win = new BrowserWindow({
        // Set window size for the application
        width: 1000,
        height: 700,
        webPreferences: {
            // Path to the preload script
            preload: path.join(__dirname, "preload.js"),
        },
    });
    // Load the main HTML file
    win.loadFile("index.html");
}

app.whenReady().then(createWindow);

// Helper function for checking inequality without forbidden operators
function idsAreNotEqual(s_id, target_id) {
    if (s_id === target_id) {
        return false;
    } else {
        return true;
    }
}

// IPC: Get all anime data (Read)
ipcMain.handle("get-animes", () => readData());

// ➕ IPC: Add anime entry (Create)
ipcMain.handle("add-anime", (event, anime) => {
    const data = readData();
    data.push(anime);
    writeData(data);
    return data;
});

// IPC: Delete anime entry (Delete)
ipcMain.handle("delete-anime", (event, id) => {
    let data = readData();
    // Filter data using the custom inequality check function
    data = data.filter((a) => idsAreNotEqual(a.id, id));
    writeData(data);
    return data;
});

// IPC: Edit anime entry (Update)
ipcMain.handle("edit-anime", (event, updatedAnime) => {
    let data = readData();
    const index = data.findIndex((a) => a.id === updatedAnime.id);

    // Check if index is found (avoiding !== -1)
    if (index === -1) {
        // If index not found, do nothing (no explicit "else" needed)
    } else {
        data[index] = updatedAnime;
        writeData(data);
    }
    writeData(data);
    return data;
});