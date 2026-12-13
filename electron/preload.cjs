const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('placarAPI', {
  isElectron: true,
  sendScoreboardState: (state) => ipcRenderer.send('scoreboard:update', state),
  getScoreboardState: () => ipcRenderer.invoke('scoreboard:get-state'),
  onScoreboardState: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('scoreboard:state', listener);
    return () => ipcRenderer.removeListener('scoreboard:state', listener);
  },
  loadPersistedData: () => ipcRenderer.invoke('storage:load'),
  savePersistedData: (payload) => ipcRenderer.invoke('storage:save', payload),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  openDisplayWindow: () => ipcRenderer.invoke('window:open-display'),
  toggleDisplayFullscreen: () => ipcRenderer.invoke('window:toggle-display-fullscreen'),
  isDisplayOpen: () => ipcRenderer.invoke('window:is-display-open'),
  exportChampionshipPdf: (payload) => ipcRenderer.invoke('pdf:export-championship', payload),
  exportChampionshipFile: (payload) => ipcRenderer.invoke('championship:export-file', payload),
  importChampionshipFile: () => ipcRenderer.invoke('championship:import-file'),
});
