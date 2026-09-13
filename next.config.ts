import type { NextConfig } from 'next'

// Export estático: o jogo exportado carrega estas páginas do próprio disco, por um
// protocolo do Electron, sem servidor nenhum rodando na máquina de quem joga.
const nextConfig: NextConfig = { output: 'export' }

export default nextConfig
