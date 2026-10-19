/**
 * A ponte da pausa entre o jogo e a barra de ferramentas do editor.
 *
 * A pausa de verdade é a do jogo, que vive fora do React, e ela muda sem passar pelo botão:
 * a troca de cena solta o laço por dentro, e o script do usuário chama `game.pause()` quando
 * quer. O rótulo que saísse só do `useState` do clique passaria a mentir nos dois casos, e o
 * clique seguinte não faria nada visível.
 *
 * O jogo avisa a cada quadro desenhado, então o valor é comparado antes de o React ser
 * acordado: por quadro isto lê um booleano e compara, e só o quadro em que a pausa mudou
 * chega a render. Nada daqui passa por biblioteca de estado.
 */

/** O que esta ponte precisa do jogo; a classe `Game` da engine serve como está. */
export interface PausableGame {
  readonly isPaused: boolean
  pause(): void
  resume(): void
  subscribe(listener: () => void): () => void
}

/** A ponte, do jeito que o `useSyncExternalStore` pede, mais as duas alças do editor. */
export interface PauseWatch {
  /** Avisa quando a pausa do jogo muda, e só então. Devolve a função que cancela. */
  subscribe(listener: () => void): () => void
  /** A pausa de agora, ou `null` enquanto não há partida de que ler. */
  read(): boolean | null
  /** Liga à partida de agora; `null` quando ela sai da tela. */
  attach(game: PausableGame | null): void
  /** Congela ou solta a partida de agora. Sem partida, não faz nada. */
  apply(paused: boolean): void
}

export function createPauseWatch(): PauseWatch {
  const listeners = new Set<() => void>()
  let game: PausableGame | null = null
  let cancel: (() => void) | null = null
  let paused: boolean | null = null

  // Roda a cada quadro desenhado do jogo. A comparação é o que mantém o React fora do
  // caminho do quadro: sem ela, cada quadro mandaria o editor renderizar de novo.
  const check = (): void => {
    const now = game === null ? null : game.isPaused
    if (now === paused) return

    paused = now
    for (const listener of listeners) listener()
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    // O valor guardado, e não `game.isPaused` na hora: o `useSyncExternalStore` precisa
    // que duas leituras do mesmo render respondam igual, e quem muda o valor avisa.
    read: () => paused,

    attach: (next) => {
      if (next === game) return

      // Primeiro cancela a inscrição antiga: sem isto, uma partida já encerrada continuaria
      // mandando quadros para esta ponte, e a barra leria a pausa do jogo errado.
      cancel?.()
      game = next
      cancel = next === null ? null : next.subscribe(check)
      check()
    },

    apply: (value) => {
      if (game === null) return

      if (value) game.pause()
      else game.resume()
      // O próximo quadro traria a mudança, mas um jogo que já parou não desenha mais
      // nenhum: o rótulo do clique não pode ficar esperando quadro que não vem.
      check()
    },
  }
}
