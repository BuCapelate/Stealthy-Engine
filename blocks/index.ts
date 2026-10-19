/**
 * A linguagem de blocos da Stealthy Engine.
 *
 * Blocos geram TypeScript em mão única: o que sai daqui é um script como qualquer
 * outro, que roda pelo mesmo registro de módulos e que a pessoa pode abrir e ler.
 */

export { BLOCK_DEFINITIONS, TOOLBOX } from './definitions'
export { fromWorkspace } from './fromWorkspace'
export { BlockError, generate } from './generate'
export { codeFromBlocks, ownershipOf } from './ownership'

export type { SavedBlock, SavedWorkspace } from './fromWorkspace'
export type { BlockScript, Condition, Handler, Statement, Value, Variable } from './model'
export type { BlocksResult, Ownership } from './ownership'
