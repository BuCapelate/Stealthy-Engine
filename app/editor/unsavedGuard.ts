import { unsavedParts } from './store'

/**
 * Fechar o editor com trabalho só na memória joga esse trabalho fora, e sair é a única das
 * saídas que o usuário dispara sem passar por botão nosso. A decisão fica aqui, pura, porque
 * é ela que separa "perdeu o que digitou" de "foi avisado": o efeito que escuta a saída é só
 * a fiação.
 */

/** O que a decisão precisa do store; é o mesmo recorte de `unsavedParts`. */
export interface UnsavedInputs {
  dirty: boolean
  scripts: Record<string, string>
  scriptsOnDisk: Record<string, string>
  blocks: Record<string, string>
  blocksOnDisk: Record<string, string>
}

/** Barrar a saída ou deixar sair. Sem nada pendente não há frase, porque não há o que avisar. */
export type ExitGuard = { blocked: false } | { blocked: true; warning: string }

/**
 * Decide se a saída do editor deve ser barrada, e com que frase. Conta as três fontes de
 * trabalho pendente — a cena, os scripts e os arquivos de blocos —, na ordem em que
 * `unsavedParts` as lista: deixar qualquer uma de fora faria a aba fechar calada justo com
 * o que o usuário acabou de digitar.
 */
export function exitGuard(state: UnsavedInputs): ExitGuard {
  const parts = unsavedParts(state)
  if (parts.length === 0) return { blocked: false }

  return {
    blocked: true,
    warning: `Há mudanças não salvas em ${parts.join(', ')}. Sair agora joga esse trabalho fora. Salve antes de fechar.`,
  }
}

/**
 * Se o `beforeunload` é quem avisa nesta casca. No navegador, sim: é a única forma de
 * segurar a aba. No aplicativo, não — o Electron **cancela o fechamento sem mostrar
 * pergunta** quando o `returnValue` recebe algo, e `electron/main.cjs` ainda não escuta
 * `will-prevent-unload` nem `close`; o botão de fechar ficaria morto, sem dizer por quê. Por
 * isso, no aplicativo ainda NÃO há aviso nenhum: quem digita e fecha a janela perde o trabalho
 * calado. É pendência conhecida, que pede um diálogo nativo do lado do Electron reusando o
 * `exitGuard` acima.
 */
export function warnsOnUnload(hasDesktopBridge: boolean): boolean {
  return !hasDesktopBridge
}
