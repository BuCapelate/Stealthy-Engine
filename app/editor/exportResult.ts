import layout from '../project/layout.json'

import type { Message } from './store'

/** O que o canal `project.export()` devolve: `null` se o usuário cancelou. */
export type ExportOutcome = { exportDir: string; problems: string[] } | null

export type ExportMessage = Pick<Message, 'kind' | 'text'>

/**
 * O `WHERE` de `electron/project-export.cjs`, com que começa toda frase de erro do canal. Fica
 * copiado e não importado de propósito: aquele módulo faz `require('node:path')` e
 * `require('node:url')` no topo, e o código do renderer não resolve builtins do Node. Quem impede
 * a cópia de envelhecer é o `exportResult.test.ts`, que lê os erros reais do canal: renomear o
 * `WHERE` lá derruba o teste aqui, em vez de mandar toda falha para a frase genérica sem aviso.
 */
const CHANNEL_WHERE = 'Exportar o jogo'

const FAILURE_HEADLINE = 'O jogo não foi exportado.'

const UNEXPECTED_FAILURE = `${CHANNEL_WHERE}: o jogo não foi exportado, por um erro que o editor não reconheceu.`

/**
 * Decide o que o console diz depois de exportar. São três saídas, e `problems` cheio
 * é um objeto verdadeiro: quem testa só `if (outcome)` anuncia sucesso para jogo que não saiu.
 * O retorno não distingue problema conferido antes da primeira escrita de problema achado
 * depois dela, e a mesma pasta é recusada em uns casos e substituída em outros. Por isso a linha
 * fixa não dá conselho nem promete destino intacto: só as frases dos problemas sabem o que fazer.
 */
export function exportMessages(outcome: ExportOutcome): ExportMessage[] {
  if (outcome === null) return [{ kind: 'info', text: 'Exportação cancelada.' }]

  if (outcome.problems.length === 0) {
    const folders = `"${layout.gameSiteFolder}" e "${layout.gameDataFolder}"`
    const identity = `A identidade permanente do jogo fica no ${layout.projectFile}, e a primeira exportação de um projeto a grava lá: por isso o arquivo pode aparecer alterado.`
    const text = `Pasta de exportação pronta em ${outcome.exportDir}, com ${folders}. ${identity} Ainda não há executável nem instalador: gerar o instalador é outro passo, que este botão não faz.`
    return [{ kind: 'info', text }]
  }

  return [
    { kind: 'erro', text: FAILURE_HEADLINE },
    ...outcome.problems.map((problem): ExportMessage => ({ kind: 'erro', text: problem })),
  ]
}

/**
 * A frase de uma exportação que levantou erro em vez de devolver `problems`. O Electron
 * embrulha a rejeição do processo principal em "Error invoking remote method ...", em inglês,
 * e a frase em pt-BR do canal começa no `WHERE` dele: o resto é cortado.
 */
export function exportFailure(problem: unknown): string {
  const message = problem instanceof Error ? problem.message : String(problem)
  const start = message.indexOf(CHANNEL_WHERE)
  return start === -1 ? UNEXPECTED_FAILURE : message.slice(start)
}
