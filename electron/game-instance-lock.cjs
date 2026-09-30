/**
 * Se esta cópia do jogo abre, e se ela fica com a trava de instância única. Fica fora do
 * game-main.cjs para ser testado sem Electron: errar aqui deixa dois gravadores sobre o mesmo
 * save, ou faz o jogo de quem joga não abrir sem uma palavra de explicação.
 *
 * A trava do Chromium é por pasta do sistema, e não por jogo. Com pasta própria ela separa uma
 * cópia do jogo da outra, que é para o que ela serve. Sem pasta própria — jogo exportado antes
 * de a identidade existir, ou pasta que o sistema recusou — a pasta é a que todos os jogos
 * Stealthy dividem, e pedir a trava ali faria o segundo jogo aberto fechar sozinho enquanto a
 * janela do primeiro vem à frente, sem nada dito a quem joga. Entre isso e deixar duas cópias
 * de um jogo sem identidade gravando o mesmo save — que é como era antes de a identidade
 * existir —, a trava fica de fora.
 */

/**
 * `canStart` diz se esta cópia segue e abre a janela; `hasLock` diz se a trava foi pedida e
 * concedida, e só quando ela foi é que existe segunda cópia para trazer esta janela à frente.
 */
function decideInstance(hasOwnUserFolder, requestLock) {
  if (!hasOwnUserFolder) return { canStart: true, hasLock: false }

  const hasLock = requestLock()
  return { canStart: hasLock, hasLock }
}

module.exports = { decideInstance }
