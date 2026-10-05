const { contextBridge, ipcRenderer } = require('electron')

/**
 * A unica porta entre o editor e o sistema. Cada funcao aqui tem um canal do outro
 * lado que confere a pasta do projeto antes de tocar no disco.
 */
contextBridge.exposeInMainWorld('stealthy', {
  electronVersion: process.versions.electron,

  project: {
    /** Abre o seletor de pasta. Devolve a raiz escolhida, ou null se cancelar. */
    pick: () => ipcRenderer.invoke('project:pick'),
    /** A raiz aberta agora, ou null. */
    root: () => ipcRenderer.invoke('project:root'),
    /** Fecha o projeto aberto. */
    close: () => ipcRenderer.invoke('project:close'),
    /** Le um arquivo de texto de dentro do projeto. */
    readFile: (relativePath) => ipcRenderer.invoke('project:readFile', relativePath),
    /** Grava um arquivo de texto dentro do projeto. */
    writeFile: (relativePath, contents) =>
      ipcRenderer.invoke('project:writeFile', relativePath, contents),
    /** Lista os arquivos de uma pasta do projeto. */
    list: (relativePath) => ipcRenderer.invoke('project:list', relativePath),
    /**
     * Monta a pasta do jogo numa pasta escolhida na hora. Devolve `null` se o usuario cancelar,
     * ou `{ exportDir, problems }`; e o jogo so saiu se `problems` estiver vazio, porque problema
     * achado na montagem volta nessa lista, e nao como erro.
     */
    export: () => ipcRenderer.invoke('project:export'),
    /**
     * URL que o navegador consegue carregar para um asset do projeto.
     * Codifica segmento a segmento: encodeURI deixaria # e ? passarem e virarem
     * fragmento e query, e o protocolo receberia so o pedaco antes deles.
     */
    assetUrl: (relativePath) =>
      `stealthy-asset://projeto/${String(relativePath).split('/').map(encodeURIComponent).join('/')}`,
  },
})
