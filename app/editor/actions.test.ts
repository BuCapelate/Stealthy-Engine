import { afterEach, describe, expect, test, vi } from 'vitest'

import { actionAvailability, closeProjectAction } from './actions'
import { useEditor } from './store'

import type { ProjectFile, SceneFile } from '@/app/project/format'

import type { ActionInputs } from './actions'

/**
 * A regra de `disabled` é o que decide se o usuário alcança Salvar, Exportar e as abas,
 * tanto no menu quanto na barra de ferramentas. Afrouxar uma condição aqui deve falhar.
 */

const idle = (): ActionInputs => ({
  busy: false,
  dirty: true,
  playing: false,
  exporting: false,
  hasProject: true,
  storeKind: 'electron',
})

describe('actionAvailability', () => {
  test('com tudo em ordem, nada fica desabilitado', () => {
    const availability = actionAvailability(idle())

    expect(availability.open.disabled).toBe(false)
    expect(availability.save.disabled).toBe(false)
    expect(availability.play.disabled).toBe(false)
    expect(availability.export.disabled).toBe(false)
    expect(availability.tabs.disabled).toBe(false)
  })

  test('Salvar espera o trabalho em andamento e só vale com algo para gravar', () => {
    expect(actionAvailability({ ...idle(), busy: true }).save.disabled).toBe(true)
    expect(actionAvailability({ ...idle(), dirty: false }).save.disabled).toBe(true)
  })

  test('Abrir espera o trabalho em andamento', () => {
    expect(actionAvailability({ ...idle(), busy: true }).open.disabled).toBe(true)
  })

  test('as abas travam enquanto o jogo roda', () => {
    expect(actionAvailability({ ...idle(), playing: true }).tabs.disabled).toBe(true)
  })

  test('Jogar trava durante a exportação', () => {
    expect(actionAvailability({ ...idle(), exporting: true }).play.disabled).toBe(true)
  })

  test('Exportar trava ocupado, jogando, sem projeto ou fora do aplicativo', () => {
    expect(actionAvailability({ ...idle(), busy: true }).export.disabled).toBe(true)
    expect(actionAvailability({ ...idle(), playing: true }).export.disabled).toBe(true)
    expect(actionAvailability({ ...idle(), hasProject: false }).export.disabled).toBe(true)
    expect(actionAvailability({ ...idle(), storeKind: 'memory' }).export.disabled).toBe(true)
  })

  test('Exportar parado por causa do jogo diz o que fazer', () => {
    const playing = actionAvailability({ ...idle(), playing: true }).export
    const stopped = actionAvailability(idle()).export

    expect(playing.reason).toContain('Pare o jogo')
    expect(stopped.reason).toBeUndefined()
  })

  test('Fechar espera o trabalho em andamento e só vale com projeto aberto', () => {
    expect(actionAvailability(idle()).close.disabled).toBe(false)
    expect(actionAvailability({ ...idle(), busy: true }).close.disabled).toBe(true)
    expect(actionAvailability({ ...idle(), hasProject: false }).close.disabled).toBe(true)
  })
})

const hooks = () => {
  const calls: string[] = []
  return {
    calls,
    setTab: (tab: string) => calls.push(`tab:${tab}`),
    setPlaying: (playing: boolean) => calls.push(`playing:${playing}`),
  }
}

describe('closeProjectAction', () => {
  const project: ProjectFile = {
    format: 1,
    name: 'Jogo',
    width: 320,
    height: 240,
    scale: 3,
    keys: {},
    scenes: ['fase1'],
    startScene: 'fase1',
  }

  const scene: SceneFile = { format: 1, name: 'Fase 1', tileMap: null, entities: [] }

  const open = (): void => {
    useEditor.getState().closed()
    useEditor.setState({ messages: [] })
    useEditor
      .getState()
      .opened(
        {
          root: '/p',
          project,
          sceneName: 'fase1',
          scene,
          scenes: { fase1: scene },
          rawScene: scene,
          assetUrl: (p) => p,
        },
        [],
        [],
        [],
      )
  }

  const confirmWith = (answer: boolean) => {
    const asked: string[] = []
    vi.stubGlobal('window', {
      confirm: (question: string) => {
        asked.push(question)
        return answer
      },
    })
    return asked
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    useEditor.getState().closed()
  })

  test('sem mudança, fecha sem perguntar e volta ao estado sem projeto', () => {
    open()
    const asked = confirmWith(true)
    const spy = hooks()

    closeProjectAction(spy)

    expect(asked).toHaveLength(0)
    expect(useEditor.getState().project).toBeNull()
    expect(spy.calls).toEqual(['tab:scene', 'playing:false'])
  })

  test('com mudança não salva, pergunta antes e, dito não, mantém o projeto', () => {
    open()
    useEditor.setState({ dirty: true })
    const asked = confirmWith(false)
    const spy = hooks()

    closeProjectAction(spy)

    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain('cena')
    expect(useEditor.getState().project).not.toBeNull()
    expect(useEditor.getState().dirty).toBe(true)
    expect(spy.calls).toEqual([])
  })

  test('com mudança não salva e confirmação, fecha', () => {
    open()
    useEditor.setState({ dirty: true })
    confirmWith(true)

    closeProjectAction(hooks())

    expect(useEditor.getState().project).toBeNull()
    expect(useEditor.getState().dirty).toBe(false)
  })

  test('sem projeto aberto não faz nada', () => {
    useEditor.getState().closed()
    const asked = confirmWith(true)
    const spy = hooks()

    closeProjectAction(spy)

    expect(asked).toHaveLength(0)
    expect(spy.calls).toEqual([])
  })
})
