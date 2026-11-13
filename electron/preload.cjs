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
     * Pergunta o formato, monta a pasta do jogo numa pasta escolhida na hora e, no "jogo pronto",
     * gera tambem os pacotes. Devolve `null` se o usuario cancelar, ou
     * `{ exportDir, problems, artifacts }`; e o jogo so saiu se `problems` estiver vazio, porque
     * problema achado na montagem volta nessa lista, e nao como erro. `artifacts` e a lista de
     * arquivos gerados, vazia em "so a pasta".
     */
    export: () => ipcRenderer.invoke('project:export'),
    /** Cada linha que o empacotamento escreve. Devolve a funcao que desliga a escuta. */
    onPackageProgress: (callback) => {
      const listener = (_event, line) => callback(line)
      ipcRenderer.on('project:package-progress', listener)
      return () => ipcRenderer.removeListener('project:package-progress', listener)
    },
    /**
     * URL que o navegador consegue carregar para um asset do projeto.
     * Codifica segmento a segmento: encodeURI deixaria # e ? passarem e virarem
     * fragmento e query, e o protocolo receberia so o pedaco antes deles.
     */
    assetUrl: (relativePath) =>
      `stealthy-asset://projeto/${String(relativePath).split('/').map(encodeURIComponent).join('/')}`,
  },
})
