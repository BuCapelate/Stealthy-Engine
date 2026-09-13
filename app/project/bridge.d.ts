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
    assetUrl(relativePath: string): string
  }
}

interface Window {
  stealthy?: StealthyBridge
}
