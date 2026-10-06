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
    /** Monta a pasta do jogo numa pasta escolhida na hora: `null` se cancelar; senão `{ exportDir, problems }`, e o jogo só saiu se `problems` estiver vazio. */
    export(): Promise<{ exportDir: string; problems: string[] } | null>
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
