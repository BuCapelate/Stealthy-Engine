/** O que o `preload.cjs` do Electron pendura em `window`. Só existe dentro do app. */
interface StealthyBridge {
  electronVersion: string
  project: {
    pick(): Promise<string | null>
    root(): Promise<string | null>
    close(): Promise<void>
    readFile(relativePath: string): Promise<string>
    writeFile(relativePath: string, contents: string): Promise<void>
    list(relativePath: string): Promise<string[]>
    /** Pergunta o formato e a pasta na hora: `null` se cancelar; senão `{ exportDir, problems, artifacts }`, e o jogo só saiu se `problems` estiver vazio. `artifacts` fica vazio quando só a pasta foi montada, e lista o instalador, a pasta e o `.tar.gz` quando o jogo pronto foi gerado; falha do empacotamento chega como rejeição. */
    export(): Promise<{ exportDir: string; problems: string[]; artifacts: string[] } | null>
    /** Recebe, linha a linha, o andamento do empacotamento do jogo pronto; devolve a função que desliga a escuta. */
    onPackageProgress(callback: (line: string) => void): () => void
    assetUrl(relativePath: string): string
  }
}

/** O que o `game-preload.cjs` pendura em `window`. Só existe na casca do jogo exportado. */
interface StealthyGameBridge {
  save: {
    read(): string
    write(text: string): void
  }
}

interface Window {
  stealthy?: StealthyBridge
  stealthyGame?: StealthyGameBridge
}
