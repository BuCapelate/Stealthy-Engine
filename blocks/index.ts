/**
 * A linguagem de blocos da Stelty Engine.
 *
 * Blocos geram TypeScript em mão única: o que sai daqui é um script como qualquer
 * outro, que roda pelo mesmo registro de módulos e que a pessoa pode abrir e ler.
 */

export { BlockError, generate } from './generate'

export type { BlockScript, Handler, Statement, Value, Variable } from './model'
