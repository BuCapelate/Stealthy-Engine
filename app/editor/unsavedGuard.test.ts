import { describe, expect, test } from 'vitest'

import { exitGuard, warnsOnUnload } from './unsavedGuard'

import type { UnsavedInputs } from './unsavedGuard'

/**
 * A saída é a única porta que o usuário abre sem botão nosso, então é aqui que a perda de
 * trabalho é barrada. Cada fonte pendente tem teste próprio: tirar uma da conta deixa a aba
 * fechar calada com ela, e é esse o defeito que estes testes seguram.
 */

const saved = (): UnsavedInputs => ({
  dirty: false,
  scripts: { 'scripts/heroi.ts': 'a' },
  scriptsOnDisk: { 'scripts/heroi.ts': 'a' },
  blocks: { 'scripts/heroi.ts': '{}' },
  blocksOnDisk: { 'scripts/heroi.ts': '{}' },
})

/** A frase do aviso, ou a falha do teste se a saída passou livre. */
function warningOf(state: UnsavedInputs): string {
  const guard = exitGuard(state)
  if (!guard.blocked) throw new Error('a saída não foi barrada')
  return guard.warning
}

describe('sair com tudo salvo', () => {
  test('não barra', () => {
    expect(exitGuard(saved()).blocked).toBe(false)
  })

  test('script que existe só no disco não conta como pendência', () => {
    const state = saved()
    state.scriptsOnDisk = { ...state.scriptsOnDisk, 'scripts/moeda.ts': 'b' }

    expect(exitGuard(state).blocked).toBe(false)
  })
})

describe('sair com trabalho pendente', () => {
  test('só a cena editada já barra, e o aviso diz a cena', () => {
    const state = { ...saved(), dirty: true }

    expect(exitGuard(state).blocked).toBe(true)
    expect(warningOf(state)).toContain('a cena')
  })

  test('só um script editado já barra, e o aviso nomeia o arquivo', () => {
    const state = saved()
    state.scripts = { 'scripts/heroi.ts': 'mudou' }

    expect(exitGuard(state).blocked).toBe(true)
    expect(warningOf(state)).toContain('scripts/heroi.ts')
  })

  test('só os blocos editados já barram, e o aviso nomeia o .blocos.json', () => {
    const state = saved()
    state.blocks = { 'scripts/heroi.ts': '{"b":1}' }

    expect(exitGuard(state).blocked).toBe(true)
    expect(warningOf(state)).toContain('scripts/heroi.blocos.json')
  })

  test('script novo, que nunca foi ao disco, também barra', () => {
    const state = saved()
    state.scripts = { ...state.scripts, 'scripts/moeda.ts': 'novo' }

    expect(warningOf(state)).toContain('scripts/moeda.ts')
  })

  test('as três fontes juntas aparecem na ordem do aviso', () => {
    const state: UnsavedInputs = {
      dirty: true,
      scripts: { 'scripts/heroi.ts': 'mudou' },
      scriptsOnDisk: { 'scripts/heroi.ts': 'a' },
      blocks: { 'scripts/moeda.ts': '{"b":1}' },
      blocksOnDisk: { 'scripts/moeda.ts': '{}' },
    }

    const warning = warningOf(state)
    const scene = warning.indexOf('a cena')
    const script = warning.indexOf('scripts/heroi.ts')
    const blocks = warning.indexOf('scripts/moeda.blocos.json')

    expect(scene).toBeGreaterThanOrEqual(0)
    expect(script).toBeGreaterThan(scene)
    expect(blocks).toBeGreaterThan(script)
  })

  test('o aviso diz o que acontece se sair, e não só o que está pendente', () => {
    const warning = warningOf({ ...saved(), dirty: true })

    expect(warning).toContain('não salvas')
    expect(warning).toContain('Salve antes')
  })
})

describe('quem avisa em cada casca', () => {
  test('no navegador o aviso é o do `beforeunload`', () => {
    expect(warnsOnUnload(false)).toBe(true)
  })

  test('no aplicativo não, porque o Electron cancelaria o fechamento sem pergunta', () => {
    expect(warnsOnUnload(true)).toBe(false)
  })
})
