const { contextBridge, ipcRenderer } = require('electron')

/**
 * A única porta entre o jogo exportado e o sistema: ler e gravar o próprio save. Nada de
 * caminho, nada de arquivo escolhido pelo jogo; quem decide onde o save mora é a casca.
 */
contextBridge.exposeInMainWorld('stealthyGame', {
  save: {
    /** O save guardado, como texto JSON. Síncrono: o jogo precisa dele antes de começar. */
    read: () => ipcRenderer.sendSync('save:read'),
    /** Pede para gravar o save inteiro, como texto JSON. */
    write: (text) => ipcRenderer.send('save:write', text),
  },
})
